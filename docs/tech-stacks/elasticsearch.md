# Elasticsearch — Zero to Hero

## What It Is & Why Use It

**Elasticsearch** is a distributed, open-source **search and analytics engine** built on Apache Lucene. It stores JSON documents and makes them searchable in near real-time with powerful full-text search, relevance ranking, aggregations, and horizontal scalability.

- **Full-text search**: tokenization, stemming, relevance scoring (BM25), fuzzy matching, autocomplete.
- **Distributed**: data is split into shards spread across nodes; replicas provide HA.
- **Near real-time**: documents are searchable ~1s after indexing.
- **Analytics**: aggregations for metrics, histograms, and dashboards.
- **Part of the Elastic Stack (ELK)**: Elasticsearch + Logstash/Beats (ingest) + Kibana (visualize).

### When to Use Elasticsearch

| Use Elasticsearch for... | Not ideal as... |
|--------------------------|-----------------|
| Full-text search (products, docs, code) | Your primary transactional store (no ACID across docs) |
| Log/event analytics (observability) | Source of truth for critical relational data |
| Autocomplete, suggestions, faceted search | Frequent-update, high-consistency OLTP |
| Aggregations/dashboards over big data | Complex joins |

> Typical pattern: your system-of-record is a SQL/NoSQL DB; you **index a copy** of searchable data into Elasticsearch.

### Where It Fits

```
[ Primary DB ] ──sync/ETL (Logstash, CDC, app code)──▶ [ Elasticsearch cluster ]
                                                              ▲
[ App / API ] ───────── search & aggregation queries ────────┘
[ Beats/Logstash ] ── logs & metrics ─▶ ES ─▶ [ Kibana dashboards ]
```

---

## Core Concepts

| Elasticsearch | Rough RDBMS analogy |
|---------------|---------------------|
| **Index** | Table/Database |
| **Document** (JSON) | Row |
| **Field** | Column |
| **Mapping** | Schema |
| **Shard** | Partition (a Lucene index) |
| **Replica** | Copy of a shard (HA + read scaling) |
| **Node / Cluster** | Server / group of servers |

- **Index**: a collection of documents with a mapping.
- **Shard**: an index is divided into primary shards (fixed at creation); each shard is a self-contained Lucene index. Replica shards are copies for redundancy and read throughput.
- **Inverted index**: the core data structure — maps each term to the documents containing it, enabling fast full-text search.
- **Analyzer**: converts text into tokens (tokenizer + filters like lowercase, stemming, stop-words) at index and query time.

---

## Installation / Quick Start

### macOS

```bash
brew tap elastic/tap
brew install elastic/tap/elasticsearch-full
elasticsearch                      # start (foreground)
# Kibana:
brew install elastic/tap/kibana-full && kibana
```

### Linux (tarball)

```bash
curl -L -O https://artifacts.elastic.co/downloads/elasticsearch/elasticsearch-8.13.0-linux-x86_64.tar.gz
tar -xzf elasticsearch-8.13.0-linux-x86_64.tar.gz
cd elasticsearch-8.13.0/
./bin/elasticsearch
```

### Docker (fastest for dev)

```bash
docker run --name es -p 9200:9200 \
  -e "discovery.type=single-node" \
  -e "xpack.security.enabled=false" \
  -d docker.elastic.co/elasticsearch/elasticsearch:8.13.0
```

### Verify

```bash
curl http://localhost:9200
# Returns cluster name, version, tagline "You Know, for Search"

curl http://localhost:9200/_cluster/health?pretty
# status: green (all shards ok) / yellow (replicas unassigned) / red (missing primary)
```

> Interact via the REST API (`curl`) or Kibana **Dev Tools** console. Examples below use HTTP verbs (Kibana style).

---

## Indexing Documents (CRUD)

### Create / index documents

```bash
# Index a document with an explicit id (PUT)
PUT /products/_doc/1
{
  "name": "Wireless Mouse",
  "description": "Ergonomic wireless mouse with USB receiver",
  "price": 29.99,
  "tags": ["electronics", "accessories"],
  "in_stock": true,
  "created_at": "2024-01-15T10:00:00Z"
}

# Auto-generated id (POST)
POST /products/_doc
{ "name": "Keyboard", "price": 49.99 }

# create only if absent
PUT /products/_create/2
{ "name": "Monitor", "price": 199.99 }
```

### Read

```bash
GET /products/_doc/1              # fetch by id
GET /products/_count             # document count
HEAD /products/_doc/1            # existence check
```

### Update

```bash
# Partial update
POST /products/_update/1
{ "doc": { "price": 24.99 } }

# Scripted update
POST /products/_update/1
{ "script": { "source": "ctx._source.price *= params.factor", "params": { "factor": 0.9 } } }

# Upsert
POST /products/_update/3
{ "doc": { "price": 10 }, "doc_as_upsert": true }
```

### Delete

```bash
DELETE /products/_doc/1
DELETE /products                 # delete whole index
POST /products/_delete_by_query
{ "query": { "term": { "in_stock": false } } }
```

### Bulk API (high throughput)

```bash
POST /_bulk
{ "index": { "_index": "products", "_id": "10" } }
{ "name": "Webcam", "price": 59.99 }
{ "index": { "_index": "products", "_id": "11" } }
{ "name": "Headset", "price": 89.99 }
{ "delete": { "_index": "products", "_id": "9" } }
```
Always use `_bulk` for loading many documents — orders of magnitude faster than one-by-one.

---

## Mappings & Field Types

Mapping defines field types and how text is analyzed. Elasticsearch can auto-detect ("dynamic mapping"), but explicit mappings are best for production.

```bash
PUT /products
{
  "settings": { "number_of_shards": 1, "number_of_replicas": 1 },
  "mappings": {
    "properties": {
      "name":        { "type": "text",
                       "fields": { "keyword": { "type": "keyword" } } },
      "description": { "type": "text", "analyzer": "english" },
      "price":       { "type": "scaled_float", "scaling_factor": 100 },
      "tags":        { "type": "keyword" },
      "in_stock":    { "type": "boolean" },
      "created_at":  { "type": "date" }
    }
  }
}
```

### `text` vs `keyword` — the most important distinction
- **`text`**: analyzed (tokenized, lowercased, stemmed) → used for **full-text search**. Not good for exact matches, sorting, or aggregations.
- **`keyword`**: stored as-is (not analyzed) → used for **exact matches, filtering, sorting, aggregations** (e.g., tags, status, ids).
- The common pattern above indexes `name` as both `text` (search) and `name.keyword` (sort/aggregate).

Other types: `integer`, `long`, `float`, `double`, `scaled_float`, `boolean`, `date`, `object`, `nested`, `geo_point`, `ip`, `dense_vector` (kNN/semantic search).

> Mappings are largely immutable — you can add fields but not change an existing field's type. To change types, reindex into a new index.

---

## Searching (Query DSL)

```bash
GET /products/_search
{ "query": { "match_all": {} } }        # everything
```

### Full-text queries

```bash
# match: analyzed full-text search on a text field
GET /products/_search
{ "query": { "match": { "description": "wireless mouse" } } }

# match_phrase: terms in order
GET /products/_search
{ "query": { "match_phrase": { "description": "wireless mouse" } } }

# multi_match across fields with boosting
GET /products/_search
{ "query": { "multi_match": {
    "query": "wireless", "fields": ["name^3", "description"] } } }   # name weighted 3x

# fuzzy (typo tolerance)
GET /products/_search
{ "query": { "match": { "name": { "query": "wireles", "fuzziness": "AUTO" } } } }
```

### Term-level queries (exact, on keyword/numeric/date)

```bash
GET /products/_search
{ "query": { "term": { "tags": "electronics" } } }        # exact

GET /products/_search
{ "query": { "terms": { "tags": ["electronics", "audio"] } } }

GET /products/_search
{ "query": { "range": { "price": { "gte": 20, "lte": 100 } } } }
```

### Compound queries with `bool`

```bash
GET /products/_search
{
  "query": {
    "bool": {
      "must":     [ { "match": { "description": "wireless" } } ],  # must match (affects score)
      "filter":   [ { "range": { "price": { "lte": 100 } } },      # must match (no score, cached)
                    { "term": { "in_stock": true } } ],
      "should":   [ { "term": { "tags": "premium" } } ],           # boosts score if matched
      "must_not": [ { "term": { "tags": "refurbished" } } ]        # exclude
    }
  }
}
```

**`must` vs `filter`**: `must` contributes to the relevance score; `filter` is a yes/no condition that doesn't affect scoring and is **cached** (faster). Use `filter` for exact/range constraints.

### Sorting, pagination, source filtering, highlighting

```bash
GET /products/_search
{
  "query": { "match": { "description": "mouse" } },
  "sort": [ { "price": "asc" }, "_score" ],
  "from": 0, "size": 10,                    # pagination (from/size limited to 10k total)
  "_source": ["name", "price"],             # return only some fields
  "highlight": { "fields": { "description": {} } }
}
```

For deep pagination beyond 10,000 results, use **`search_after`** (with a sort + tiebreaker) or the **Scroll**/**PIT** API for exports.

---

## Relevance Scoring

Elasticsearch ranks results by a relevance `_score` using **BM25** by default, which considers:
- **Term frequency (TF)**: more occurrences of the term → higher score.
- **Inverse document frequency (IDF)**: rarer terms across the index → higher weight.
- **Field length normalization**: matches in shorter fields score higher.

Tune relevance with field boosting (`name^3`), `function_score`, `boosting` queries, and analyzers/synonyms.

---

## Aggregations (Analytics)

Aggregations compute metrics and group data — like SQL `GROUP BY` on steroids.

```bash
GET /products/_search
{
  "size": 0,                                   # 0 hits: only want aggregations
  "aggs": {
    "avg_price":   { "avg":   { "field": "price" } },        # metric
    "max_price":   { "max":   { "field": "price" } },
    "by_tag": {                                              # bucket
      "terms": { "field": "tags", "size": 10 },
      "aggs": {                                              # nested sub-aggregation
        "avg_price_per_tag": { "avg": { "field": "price" } }
      }
    },
    "price_ranges": {
      "range": { "field": "price",
                 "ranges": [ {"to":50}, {"from":50,"to":100}, {"from":100} ] }
    },
    "over_time": {
      "date_histogram": { "field": "created_at", "calendar_interval": "day" }
    }
  }
}
```

- **Metric aggs**: `avg`, `sum`, `min`, `max`, `stats`, `cardinality` (unique count), `percentiles`.
- **Bucket aggs**: `terms`, `range`, `date_histogram`, `histogram`, `filters`.
- **Pipeline aggs**: operate on other aggs' output (`derivative`, `cumulative_sum`, `moving_avg`).

> Aggregations run on `keyword`/numeric/date fields, not analyzed `text` fields.

---

## Analyzers & Text Analysis

```bash
# Test how text is tokenized
POST /_analyze
{ "analyzer": "standard", "text": "The Quick Brown Foxes!" }
# -> [the, quick, brown, foxes]

POST /_analyze
{ "analyzer": "english", "text": "running runners ran" }
# -> [run, runner, ran]   (stemming)
```

- **Analyzer** = character filters + tokenizer + token filters.
- Built-in: `standard`, `simple`, `whitespace`, `keyword`, language analyzers (`english`, etc.).
- **Custom analyzer** example (edge n-grams for autocomplete):

```bash
PUT /autocomplete
{
  "settings": {
    "analysis": {
      "analyzer": { "autocomplete": {
          "tokenizer": "autocomplete_tok", "filter": ["lowercase"] } },
      "tokenizer": { "autocomplete_tok": {
          "type": "edge_ngram", "min_gram": 2, "max_gram": 10,
          "token_chars": ["letter"] } }
    }
  }
}
```

Analysis at index time and query time should be consistent (Elasticsearch uses the field's `search_analyzer`/`analyzer`).

---

## Distributed Architecture

- **Cluster**: one or more nodes sharing data and workload, identified by a cluster name.
- **Node roles**: master-eligible (cluster state), data (store shards), ingest (preprocess), coordinating (route requests).
- **Primary shards**: fixed number set at index creation; documents are routed to a shard by `hash(_routing) % num_primary_shards`.
- **Replica shards**: copies of primaries on other nodes → high availability + read scaling. Adjustable anytime.
- **Cluster health**: `green` (all shards assigned), `yellow` (replicas unassigned, e.g., single node), `red` (a primary is missing).

```bash
GET /_cluster/health
GET /_cat/nodes?v
GET /_cat/indices?v
GET /_cat/shards?v
```

### Choosing shard counts
- Too many small shards = overhead; too few large shards = poor parallelism/rebalancing.
- Rule of thumb: keep shards ~10–50 GB; you can't change primary shard count without reindexing (use aliases + reindex, or the split/shrink APIs).

---

## Index Lifecycle & Aliases

- **Aliases**: a pointer to one or more indices — lets you reindex/swap indices with zero downtime (apps query the alias).
  ```bash
  POST /_aliases
  { "actions": [
      { "remove": { "index": "products_v1", "alias": "products" } },
      { "add":    { "index": "products_v2", "alias": "products" } } ] }
  ```
- **Reindex** to change mappings/analyzers:
  ```bash
  POST /_reindex
  { "source": { "index": "products_v1" }, "dest": { "index": "products_v2" } }
  ```
- **ILM (Index Lifecycle Management)**: automate rollover, shrink, freeze, and delete phases for time-series/log indices (hot → warm → cold → delete).

---

## Client Example (Python)

```python
# pip install elasticsearch
from elasticsearch import Elasticsearch, helpers

es = Elasticsearch("http://localhost:9200")

# Index a document
es.index(index="products", id="1",
         document={"name": "Mouse", "price": 29.99})

# Bulk index
docs = [{"_index": "products", "_source": {"name": f"item{i}", "price": i}}
        for i in range(1000)]
helpers.bulk(es, docs)

# Search
resp = es.search(index="products", query={
    "bool": {
        "must":   [{"match": {"name": "mouse"}}],
        "filter": [{"range": {"price": {"lte": 50}}}]
    }
})
for hit in resp["hits"]["hits"]:
    print(hit["_score"], hit["_source"])
```

---

## Best Practices

- Define explicit mappings; use `text` for search and `keyword` for exact/sort/aggregate (multi-field pattern).
- Use the **Bulk API** for indexing throughput; batch 1k–5k docs (a few MB) per request.
- Use `filter` (cached, no scoring) for exact/range constraints; reserve `must` for relevance.
- Use aliases so you can reindex without downtime.
- Right-size shards (~10–50 GB); don't over-shard.
- For deep pagination/exports use `search_after`/PIT, not huge `from`.
- Use ILM for time-based (log) indices; delete old data automatically.
- Keep Elasticsearch as a search index, not the source of truth — be able to rebuild from the primary DB.
- Secure it: enable security (auth, TLS, RBAC); never expose 9200 publicly.
- Give the JVM heap ≤ 50% of RAM and ≤ ~31 GB (leave the rest for the OS file cache).

## Common Pitfalls

- Searching/aggregating on an analyzed `text` field expecting exact matches — use `keyword`.
- Trying to sort/aggregate on `text` fields (fails or requires fielddata — avoid).
- Deep pagination with large `from`/`size` (memory-heavy, capped at 10k).
- Indexing documents one at a time instead of bulk.
- Over-sharding, creating thousands of tiny shards.
- Expecting immediate visibility — indexing is near real-time (~1s refresh).
- Changing a field's type in place (impossible — you must reindex).
- Using Elasticsearch as a transactional database (no cross-document ACID/joins).
- Exposing the cluster to the internet without security enabled.

---

## Cheat Sheet

```bash
# Cluster / cat APIs
GET /_cluster/health
GET /_cat/indices?v
GET /_cat/nodes?v
GET /_cat/shards?v

# Index management
PUT /idx { "settings": {...}, "mappings": {...} }
GET /idx/_mapping
DELETE /idx
POST /_reindex { "source": {"index":"a"}, "dest": {"index":"b"} }

# CRUD
PUT /idx/_doc/1 { ... }
GET /idx/_doc/1
POST /idx/_update/1 { "doc": {...} }
DELETE /idx/_doc/1
POST /_bulk  (newline-delimited actions)

# Search
GET /idx/_search { "query": { "match": { "field": "text" } } }
GET /idx/_search { "query": { "bool": { "must":[...], "filter":[...] } } }
GET /idx/_search { "size":0, "aggs": { "a": { "terms": { "field":"tag" } } } }

# Analysis
POST /_analyze { "analyzer":"standard", "text":"..." }
```

---

## Interview Questions

**1. What is Elasticsearch and what is it built on?**
Elasticsearch is a distributed search and analytics engine built on Apache Lucene. It stores JSON documents, uses inverted indexes for fast full-text search, ranks results by relevance, supports aggregations, and scales horizontally via sharding and replication.

**2. What is an inverted index?**
A data structure that maps each unique term to the list of documents (and positions) containing it. Instead of scanning every document, Elasticsearch looks up the term and instantly finds matching documents — the foundation of fast full-text search.

**3. Explain the difference between `text` and `keyword` field types.**
`text` fields are analyzed (tokenized, lowercased, stemmed) for full-text search and are not suitable for exact matching, sorting, or aggregations. `keyword` fields are stored verbatim and used for exact matches, filtering, sorting, and aggregations. A common pattern indexes a field as both (multi-field).

**4. What are shards and replicas?**
A primary shard is a self-contained Lucene index holding part of an index's data; the number of primaries is fixed at creation. Replica shards are copies of primaries stored on other nodes, providing high availability (failover) and increased read throughput. Documents route to a shard via a hash of their routing value.

**5. What does cluster health green/yellow/red mean?**
Green: all primary and replica shards are assigned. Yellow: all primaries are assigned but some replicas aren't (e.g., a single-node cluster) — data is available but not fully redundant. Red: at least one primary shard is unassigned, so some data is unavailable.

**6. What's the difference between `must` and `filter` in a bool query?**
Both must match, but `must` clauses contribute to the relevance `_score`, while `filter` clauses are boolean yes/no conditions that don't affect scoring and are cached, making them faster. Use `filter` for exact/range constraints and `must` for text relevance.

**7. How does relevance scoring work?**
By default Elasticsearch uses BM25, combining term frequency (more occurrences → higher), inverse document frequency (rarer terms weighted more), and field-length normalization (shorter fields score higher). You can tune it with boosts, function_score, and analyzers/synonyms.

**8. What is an analyzer?**
A pipeline that converts text into tokens: character filters, a tokenizer, and token filters (lowercase, stemming, stop-words, synonyms). Analyzers run at index and query time; consistent analysis ensures queries match indexed terms. You can use built-in or custom analyzers (e.g., edge n-grams for autocomplete).

**9. How do aggregations work and when are they used?**
Aggregations summarize data: metric aggs (avg, sum, cardinality, percentiles) compute values, bucket aggs (terms, range, date_histogram) group documents, and pipeline aggs operate on other aggs' results. They power dashboards and analytics and run on keyword/numeric/date fields, not analyzed text.

**10. Why shouldn't Elasticsearch be your primary database?**
It lacks cross-document ACID transactions and relational joins, is near-real-time (not immediately consistent), and mappings are largely immutable. It's optimized as a search/analytics layer; the recommended pattern keeps a durable primary DB and indexes searchable data into Elasticsearch, so the index can be rebuilt.

**11. How do you handle deep pagination?**
Avoid large `from`/`size` (memory-heavy, capped at 10,000). Use `search_after` with a sort and a tiebreaker for user-facing pagination, or the Scroll/Point-in-Time (PIT) APIs for large exports.

**12. How do you change a field's mapping/type?**
You can't change an existing field's type in place. You create a new index with the corrected mapping and use the Reindex API to copy data, then switch an alias to point to the new index for zero-downtime cutover.

**13. What is an index alias and why is it useful?**
An alias is a virtual name pointing to one or more indices. Applications query the alias instead of a concrete index, enabling zero-downtime reindexing/versioning (swap the alias atomically), rollovers, and querying multiple indices as one.

**14. How do you index data efficiently?**
Use the Bulk API to send many operations per request (batches of a few MB / thousands of docs), disable/relax refresh during large loads, use multiple threads/clients, and ensure adequate shards. Avoid indexing documents one at a time.

**15. What is the ELK/Elastic Stack?**
A common architecture: Elasticsearch (search/storage/analytics), Logstash or Beats (data ingestion/shipping and transformation), and Kibana (visualization and dashboards). It's widely used for log aggregation, observability, and analytics.
