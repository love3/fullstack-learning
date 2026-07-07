# Apache Spark & Databricks — Zero to Hero

## What It Is & Why Use It

**Apache Spark** is a distributed, in-memory data processing engine for large-scale data. It parallelizes computation across a cluster, making it fast for batch ETL, SQL analytics, streaming, and machine learning on datasets far too big for a single machine.

**Databricks** is a managed cloud platform (founded by Spark's creators) that packages Spark with collaborative notebooks, managed clusters, jobs/scheduling, and **Delta Lake** (an ACID storage layer). It removes the operational burden of running Spark yourself.

### Why use Spark
- **Scale** — processes terabytes/petabytes across many nodes.
- **Speed** — in-memory computation (10–100x faster than MapReduce for iterative work).
- **Unified** — one engine for batch, SQL, streaming, and ML.
- **Language options** — Scala, Python (PySpark), Java, R, SQL.
- **Lazy + optimized** — builds an execution plan and optimizes it (Catalyst) before running.

### Where it fits in a fullstack/data app
Spark is the **data engineering / analytics** backbone: ingest raw data from S3/Kafka/databases → clean & transform → aggregate → write to a data warehouse / Delta Lake / feature store → serve dashboards, reports, or ML models. Your application databases stay operational; Spark handles the heavy analytical lifting.

---

## Big Data Concepts

- **Distributed computing**: data is split into partitions processed in parallel across executors on many machines.
- **Horizontal scaling**: add more nodes rather than a bigger single machine.
- **Data locality**: move computation to where data lives to minimize network transfer.
- **Fault tolerance**: Spark tracks lineage so lost partitions can be recomputed.
- **Shuffle**: redistributing data across the cluster (e.g., for joins/groupBy) — expensive, involves network + disk I/O.

### Spark Architecture
```
                 ┌──────────────────┐
   Your code ──▶ │  Driver Program  │  (SparkContext / SparkSession)
                 │  - builds DAG    │
                 │  - schedules     │
                 └────────┬─────────┘
                          │  via Cluster Manager (YARN/K8s/Standalone)
        ┌─────────────────┼──────────────────┐
   ┌────▼────┐       ┌────▼────┐        ┌────▼────┐
   │Executor │       │Executor │        │Executor │   ← run tasks on partitions
   │ (tasks) │       │ (tasks) │        │ (tasks) │
   └─────────┘       └─────────┘        └─────────┘
```
- **Driver** — runs `main()`, builds the execution plan (DAG), schedules tasks, collects results.
- **Cluster Manager** — allocates resources (YARN, Kubernetes, Standalone, Databricks).
- **Executors** — worker processes that run tasks and cache data.
- **Task** — unit of work on a single partition. **Stage** — group of tasks without a shuffle. **Job** — triggered by an action.

---

## Installation / Quick Start

### macOS
```bash
brew install apache-spark        # includes spark-shell, pyspark, spark-submit
pip install pyspark              # Python-only, easiest for local dev
pyspark                          # interactive Python shell
```

### Linux
```bash
sudo apt-get install -y openjdk-17-jdk    # Spark needs a JVM
pip install pyspark
# Or download a release:
wget https://dlcdn.apache.org/spark/spark-3.5.1/spark-3.5.1-bin-hadoop3.tgz
tar xzf spark-3.5.1-bin-hadoop3.tgz
export SPARK_HOME=$PWD/spark-3.5.1-bin-hadoop3
export PATH=$SPARK_HOME/bin:$PATH
```

### First PySpark program
```python
from pyspark.sql import SparkSession

spark = (SparkSession.builder
         .appName("hello-spark")
         .master("local[*]")     # use all local cores
         .getOrCreate())

df = spark.range(1, 1000000)
print("Count:", df.count())
print("Sum:", df.selectExpr("sum(id)").collect()[0][0])

spark.stop()
```
```bash
python hello.py
# or submit to a cluster:
spark-submit --master yarn --deploy-mode cluster hello.py
```

---

## RDDs (the low-level foundation)

**RDD** (Resilient Distributed Dataset) — an immutable, partitioned, fault-tolerant collection. The original Spark abstraction. You'll mostly use DataFrames now, but understanding RDDs explains Spark's model.

```python
sc = spark.sparkContext

rdd = sc.parallelize([1, 2, 3, 4, 5], numSlices=2)   # 2 partitions

# Transformations (lazy — build lineage, don't execute)
doubled = rdd.map(lambda x: x * 2)
evens   = rdd.filter(lambda x: x % 2 == 0)
flat    = sc.parallelize(["a b", "c d"]).flatMap(lambda s: s.split())

# Actions (trigger execution)
print(doubled.collect())       # [2,4,6,8,10]
print(rdd.reduce(lambda a, b: a + b))   # 15
print(rdd.count())

# Word count (the classic)
text = sc.textFile("data.txt")
counts = (text.flatMap(lambda line: line.split())
              .map(lambda w: (w, 1))
              .reduceByKey(lambda a, b: a + b))
counts.saveAsTextFile("output/")
```

**Resilient** = lineage graph lets Spark recompute lost partitions. **Distributed** = split across nodes.

---

## DataFrames (the modern API)

A **DataFrame** is a distributed table with named, typed columns — like a SQL table or pandas DataFrame, but distributed and optimized by Spark's **Catalyst** optimizer and **Tungsten** execution engine. Prefer DataFrames/Datasets over RDDs.

```python
from pyspark.sql import functions as F
from pyspark.sql.types import StructType, StructField, StringType, IntegerType

# Create from data
data = [("Alice", 30, "NYC"), ("Bob", 25, "SF"), ("Carol", 35, "NYC")]
df = spark.createDataFrame(data, ["name", "age", "city"])

# Read from files (schema inferred or explicit)
df = spark.read.option("header", True).option("inferSchema", True).csv("people.csv")
df = spark.read.json("events.json")
df = spark.read.parquet("s3://bucket/data/")     # columnar, preferred

# Explicit schema (faster, safer than inferSchema)
schema = StructType([
    StructField("name", StringType(), True),
    StructField("age",  IntegerType(), True),
])
df = spark.read.schema(schema).csv("people.csv")

df.printSchema()
df.show(5, truncate=False)
```

### Transformations vs Actions

**Transformations** are *lazy* — they build a plan without executing. **Actions** trigger the computation.

```python
# --- Transformations (lazy) ---
df.select("name", "age")
df.filter(F.col("age") > 28)             # or df.where(...)
df.withColumn("age_next", F.col("age") + 1)
df.withColumnRenamed("city", "location")
df.drop("city")
df.distinct()
df.orderBy(F.col("age").desc())
df.groupBy("city").agg(F.avg("age").alias("avg_age"), F.count("*").alias("n"))
df.join(other_df, on="id", how="inner")   # inner/left/right/outer/semi/anti

# --- Actions (trigger execution) ---
df.show()            # print rows
df.count()           # number of rows
df.collect()         # bring ALL rows to driver (careful with big data!)
df.take(5)           # first 5 rows to driver
df.first()
df.write.parquet("output/")
df.toPandas()        # convert to pandas (small data only)
```

### Common operations
```python
# Aggregations
(df.groupBy("city")
   .agg(F.avg("age").alias("avg_age"),
        F.max("age").alias("max_age"),
        F.count("*").alias("count"))
   .orderBy(F.desc("count"))
   .show())

# Window functions (ranking, running totals)
from pyspark.sql.window import Window
w = Window.partitionBy("city").orderBy(F.desc("age"))
df.withColumn("rank", F.rank().over(w)).show()

# Handling nulls
df.na.fill({"age": 0})
df.na.drop(subset=["name"])

# UDFs (use built-ins first — UDFs are slower)
@F.udf(returnType=StringType())
def initial(name):
    return name[0] if name else None
df.withColumn("init", initial(F.col("name"))).show()
```

---

## Spark SQL

Register DataFrames as views and query with SQL — equivalent to the DataFrame API (same optimizer).

```python
df.createOrReplaceTempView("people")

result = spark.sql("""
    SELECT city, AVG(age) AS avg_age, COUNT(*) AS n
    FROM people
    WHERE age > 20
    GROUP BY city
    HAVING COUNT(*) > 1
    ORDER BY avg_age DESC
""")
result.show()

# Managed tables (persist to a catalog / warehouse)
spark.sql("CREATE TABLE IF NOT EXISTS users (id INT, name STRING) USING parquet")
spark.sql("INSERT INTO users VALUES (1, 'Alice')")
```

---

## Partitioning & Performance

Partitioning controls parallelism and shuffle cost — the #1 driver of Spark performance.

```python
df.rdd.getNumPartitions()            # inspect partition count

# repartition: full shuffle, exact target count (increase or rebalance)
df2 = df.repartition(200, "city")

# coalesce: no full shuffle, only reduces partitions (efficient for writes)
df3 = df.coalesce(10)

# Partition on write (creates directory structure city=NYC/, city=SF/)
df.write.partitionBy("city").parquet("s3://bucket/people/")

# Caching: persist reused DataFrames in memory
df.cache()            # or df.persist(StorageLevel.MEMORY_AND_DISK)
df.count()            # materializes the cache
df.unpersist()
```

### Key performance concepts
- **Shuffle** — the expensive operation (joins, groupBy, repartition, distinct). Minimize it.
- **Broadcast join** — for a small table, broadcast it to all executors to avoid shuffling the big one:
  ```python
  from pyspark.sql.functions import broadcast
  big_df.join(broadcast(small_df), "key")
  ```
- **Predicate/column pruning** — filter early and select only needed columns; Parquet + Catalyst push filters down.
- **Data skew** — uneven partition sizes stall tasks; mitigate with salting or Adaptive Query Execution (AQE).
- **File formats** — prefer **Parquet/Delta** (columnar, compressed, splittable) over CSV/JSON.
- **Avoid `collect()`** on large data — it pulls everything to the driver (OOM risk).

```python
# Enable Adaptive Query Execution (on by default in Spark 3.x)
spark.conf.set("spark.sql.adaptive.enabled", "true")
spark.conf.set("spark.sql.shuffle.partitions", "200")   # default shuffle parallelism

df.explain(True)     # inspect the physical/logical plan
```

---

## Structured Streaming (bonus)

Same DataFrame API, but on unbounded data.

```python
stream = (spark.readStream
          .format("kafka")
          .option("kafka.bootstrap.servers", "broker:9092")
          .option("subscribe", "events")
          .load())

agg = (stream.selectExpr("CAST(value AS STRING) AS json")
             .groupBy(F.window(F.current_timestamp(), "1 minute"))
             .count())

query = (agg.writeStream
            .outputMode("update")
            .format("console")
            .trigger(processingTime="30 seconds")
            .start())
query.awaitTermination()
```

---

## Databricks

Databricks is the managed platform layer on top of Spark.

### Notebooks
- Interactive, collaborative documents mixing code (Python/SQL/Scala/R), visualizations, and markdown.
- Cells run against an attached **cluster**.
- Magic commands: `%sql`, `%python`, `%md`, `%sh`, `%run ./other_notebook`.

```python
# In a Databricks notebook cell
df = spark.read.format("delta").load("/mnt/data/events")
display(df)          # rich interactive table + built-in charts
```
```sql
-- %sql cell
SELECT city, COUNT(*) FROM events GROUP BY city
```

### Clusters
- **All-purpose clusters** — interactive, shared, for development/exploration.
- **Job clusters** — ephemeral, created for a scheduled job and terminated after (cheaper).
- **Autoscaling** — add/remove workers based on load. **Auto-termination** — shut down idle clusters to save cost.

### Jobs
Scheduled/automated workflows running notebooks, JARs, or Python scripts — the production counterpart to notebooks. Support dependencies (task graphs), retries, alerts, and parameters. This is how you productionize pipelines.

### Delta Lake
An open-source **ACID storage layer** over Parquet on cloud object storage. It's the heart of the Databricks "lakehouse."

**Key features:**
- **ACID transactions** — reliable concurrent reads/writes (no partial/corrupt data).
- **Time travel** — query historical versions of a table.
- **Schema enforcement & evolution** — reject/allow schema changes safely.
- **Upserts/deletes (MERGE)** — full DML on data lake files.
- **Unified batch + streaming** — same table for both.

```python
# Write a Delta table
df.write.format("delta").mode("overwrite").save("/mnt/delta/events")

# Read it
delta_df = spark.read.format("delta").load("/mnt/delta/events")

# Time travel
old = spark.read.format("delta").option("versionAsOf", 3).load("/mnt/delta/events")
old = spark.read.format("delta").option("timestampAsOf", "2024-01-01").load("...")
```
```sql
-- SQL: MERGE (upsert), UPDATE, DELETE — impossible on plain Parquet
MERGE INTO target t
USING updates u ON t.id = u.id
WHEN MATCHED THEN UPDATE SET t.value = u.value
WHEN NOT MATCHED THEN INSERT (id, value) VALUES (u.id, u.value);

DESCRIBE HISTORY delta.`/mnt/delta/events`;   -- audit / versions
OPTIMIZE delta.`/mnt/delta/events`;           -- compact small files
VACUUM  delta.`/mnt/delta/events` RETAIN 168 HOURS;  -- clean old files
```

The **medallion architecture**: Bronze (raw) → Silver (cleaned/conformed) → Gold (aggregated/business-ready) Delta tables.

---

## Best Practices

1. **Use DataFrames/SQL over RDDs** — Catalyst optimizes them; RDDs are opaque.
2. **Define explicit schemas** — avoid `inferSchema` scanning cost and type surprises.
3. **Filter and select early** — prune rows/columns before shuffles/joins.
4. **Minimize shuffles** — prefer broadcast joins for small tables; avoid needless `repartition`.
5. **Use columnar formats (Parquet/Delta)** — compression, predicate pushdown, splittability.
6. **Avoid `collect()`/`toPandas()` on big data** — driver OOM.
7. **Cache only reused DataFrames**, and `unpersist` when done.
8. **Tune partition count** (`spark.sql.shuffle.partitions`) and enable AQE.
9. **Prefer built-in functions over Python UDFs** (UDFs serialize row-by-row).
10. **On Databricks**: use job clusters + auto-termination for cost; Delta for reliability; medallion layering.
11. **Handle skew** with salting/AQE skew join optimization.

---

## Common Pitfalls

- **`collect()` on huge datasets** → driver out-of-memory crash.
- **Expecting eager execution** → transformations are lazy; nothing runs until an action.
- **Too many/few partitions** → tiny tasks overhead vs poor parallelism/skew.
- **Wide transformations everywhere** → excessive shuffles dominate runtime.
- **Python UDFs in hot paths** → serialization overhead; use native functions/pandas UDFs.
- **Ignoring data skew** → a few tasks run forever while others finish.
- **Small files problem** → millions of tiny files kill performance; compact (`OPTIMIZE`) / coalesce.
- **`inferSchema` on large CSVs** → an extra full scan; provide a schema.
- **Not caching reused DataFrames** → recomputing the whole lineage repeatedly.

---

## Cheat Sheet

```python
# Session
spark = SparkSession.builder.appName("x").getOrCreate()

# Read / Write
spark.read.parquet(path) / .csv(path, header=True) / .json(path)
df.write.mode("overwrite").partitionBy("col").parquet(path)
df.write.format("delta").save(path)

# Transformations (lazy)
select filter where withColumn drop distinct orderBy
groupBy().agg() join dropDuplicates fillna

# Actions (eager)
show count collect take first write toPandas

# Performance
df.cache() / df.unpersist()      df.repartition(n) / df.coalesce(n)
broadcast(small_df)              df.explain(True)
spark.conf.set("spark.sql.shuffle.partitions", "200")

# SQL
df.createOrReplaceTempView("t"); spark.sql("SELECT ... FROM t")
```

| Concept | RDD | DataFrame |
| --- | --- | --- |
| Abstraction | Low-level objects | Named typed columns |
| Optimization | None (manual) | Catalyst optimizer |
| API | map/filter/reduce | SQL-like + functions |
| Recommended | Rarely | Yes (default) |

---

## Interview Questions

**1. What is Apache Spark and how does it differ from Hadoop MapReduce?**
Spark is a distributed in-memory processing engine. Unlike MapReduce, which writes intermediate results to disk between steps, Spark keeps data in memory across operations and builds an optimized DAG, making iterative and interactive workloads 10–100x faster. It's also unified (batch, SQL, streaming, ML) with high-level APIs.

**2. Explain transformations vs actions.**
Transformations (map, filter, select, join, groupBy) are lazy — they define a new dataset and build a lineage/DAG without executing. Actions (count, collect, show, write) trigger actual computation. Laziness lets Spark optimize the whole plan before running it.

**3. What is an RDD and what does "resilient" mean?**
An RDD is a Resilient Distributed Dataset — an immutable, partitioned collection processed in parallel. "Resilient" means Spark records each RDD's lineage (the transformations that built it), so if a partition is lost, it can be recomputed rather than replicated.

**4. RDD vs DataFrame vs Dataset — when to use which?**
RDDs are low-level, unoptimized, and typed by objects. DataFrames are distributed tables optimized by Catalyst (recommended for most work). Datasets (Scala/Java) add compile-time type safety on top of DataFrames. Use DataFrames/SQL by default; drop to RDDs only for fine-grained control.

**5. What is a shuffle and why is it expensive?**
A shuffle redistributes data across the cluster (needed for joins, groupBy, repartition, distinct). It involves serializing, writing to disk, and transferring data over the network between executors — the most costly operation in Spark. Minimizing shuffles is central to performance tuning.

**6. What is a broadcast join?**
When one side of a join is small, Spark can broadcast (copy) it to every executor so the large table doesn't need to be shuffled. This turns an expensive shuffle join into a local map-side join. Use `broadcast(df)` or rely on AQE/`autoBroadcastJoinThreshold`.

**7. Describe Spark's architecture.**
A driver program runs the application, builds the DAG, and schedules work. A cluster manager (YARN/K8s/Standalone/Databricks) allocates resources. Executors run tasks on data partitions and cache data. Work is divided into jobs (per action) → stages (split by shuffles) → tasks (per partition).

**8. How does partitioning affect performance?**
Partitions determine parallelism. Too few underutilize the cluster and cause huge tasks; too many add scheduling overhead and tiny-file problems. Skewed partitions stall on straggler tasks. Tune `spark.sql.shuffle.partitions`, use `repartition`/`coalesce` appropriately, and enable AQE.

**9. repartition vs coalesce?**
`repartition(n)` does a full shuffle to reach exactly n partitions (can increase or rebalance). `coalesce(n)` only reduces partitions by merging without a full shuffle — cheaper, ideal before writing output, but can't increase partitions or fix skew.

**10. Why avoid `collect()`?**
`collect()` pulls all distributed data back to the single driver's memory. On large datasets this causes driver out-of-memory errors. Use `take(n)`/`show()` for sampling, or write results to storage instead.

**11. What is Delta Lake and why is it valuable?**
Delta Lake is an ACID storage layer over Parquet on object storage. It adds transactions, schema enforcement/evolution, upserts/deletes (MERGE), time travel, and unified batch+streaming — turning an unreliable data lake into a reliable "lakehouse."

**12. What is time travel in Delta Lake?**
Delta maintains a transaction log of table versions, letting you query historical snapshots via `versionAsOf` or `timestampAsOf`. Useful for audits, reproducing reports, debugging, and rolling back bad writes.

**13. All-purpose vs job clusters in Databricks?**
All-purpose clusters are long-lived, interactive, shared for development. Job clusters are ephemeral — spun up for a scheduled job and terminated on completion — which is cheaper and more isolated for production workloads.

**14. When would you use a UDF and what's the downside?**
Use a UDF when built-in functions can't express your logic. Downside: Python UDFs serialize data row-by-row between the JVM and Python, bypassing Catalyst optimization, so they're slow. Prefer built-in SQL functions, and use pandas/vectorized UDFs when a custom function is unavoidable.

**15. How do you handle data skew?**
Detect it via the Spark UI (straggler tasks). Mitigate by enabling AQE skew join handling, salting skewed keys (adding a random prefix to distribute them), broadcasting small dimension tables, or pre-aggregating. The goal is evening out partition sizes so no single task dominates.
