# Kafka & RabbitMQ — Zero to Hero (Messaging & Event Streaming)

## What is messaging & why use it

In a fullstack/microservices system, services often need to communicate **asynchronously**. Instead of calling each other directly (synchronous, tightly coupled), they send **messages** through a **broker**. This decouples producers from consumers.

**Why use a message broker:**
- **Decoupling** — producers don't know/care who consumes.
- **Asynchronous processing** — offload slow work (emails, image processing) from the request path.
- **Load leveling / buffering** — absorb traffic spikes; consumers process at their own pace.
- **Resilience** — messages persist if a consumer is down.
- **Scalability** — add more consumers to process faster.
- **Event-driven architecture** — services react to events (order placed → notify, bill, ship).

**Where it fits in a fullstack app:**

```
[ Web/API ] --produces--> [ Broker (Kafka/RabbitMQ) ] --consumes--> [ Workers/Services ]
   (fast response)              (buffer + route)          (email, analytics, billing…)
```

---

## Core Messaging Concepts

- **Producer** — sends messages.
- **Consumer** — receives/processes messages.
- **Broker** — the server that stores and routes messages.
- **Message/Event** — a unit of data (often JSON/Avro/Protobuf).
- **Queue** — ordered buffer; typically each message goes to one consumer.
- **Topic** — a named channel/category of messages.
- **Pub/Sub** — one message delivered to many subscribers.
- **Acknowledgment (ack)** — consumer confirms processing so the broker can drop/advance.
- **Delivery guarantees:**
  - *At-most-once* — may lose messages, never duplicates.
  - *At-least-once* — never lose, but may duplicate (consumers must be **idempotent**).
  - *Exactly-once* — no loss, no dup (hardest; Kafka supports it in limited scenarios).

---

## Kafka vs RabbitMQ — the big picture

| Dimension | Apache Kafka | RabbitMQ |
|---|---|---|
| Model | Distributed **event log / streaming** | Traditional **message broker / queue** |
| Data retention | Messages persist for a configurable time; **replayable** | Deleted after consumed & acked |
| Consumption | Consumers track their own **offset** (pull) | Broker pushes; message removed after ack |
| Ordering | Per-partition ordering | Per-queue ordering |
| Throughput | Very high (millions/sec) | High, but lower than Kafka |
| Routing | Simple (topic/partition) | Rich (exchanges: direct/topic/fanout/headers) |
| Best for | Event streaming, logs, analytics, event sourcing, high throughput | Task queues, RPC, complex routing, per-message priorities |

**Rule of thumb:**
- Choose **Kafka** for high-volume event streams, log aggregation, replayable event history, stream processing, and multiple independent consumer groups reading the same data.
- Choose **RabbitMQ** for classic task/job queues, request/reply, priority queues, and sophisticated routing where messages are consumed once and discarded.

---

## Part 1: Apache Kafka

### Kafka core concepts

- **Topic** — a named stream of records (like a category). Append-only log.
- **Partition** — a topic is split into partitions for parallelism and scale. Ordering is guaranteed **within** a partition, not across partitions.
- **Offset** — the position/index of a record within a partition. Consumers track offsets.
- **Producer** — writes records to topics; a partition key determines which partition (same key → same partition → ordered).
- **Consumer group** — a set of consumers sharing a `group.id`. Each partition is consumed by exactly **one** consumer in the group → this is how Kafka load-balances and scales.
- **Broker** — a Kafka server; a **cluster** is multiple brokers.
- **Replication** — each partition is replicated across brokers for fault tolerance (leader + followers).
- **Retention** — records stay for a time/size limit regardless of consumption → enables **replay**.

```
Topic "orders" (3 partitions)          Consumer Group "billing" (2 consumers)
 ┌ P0: [o1][o4][o7] ...  ┐  -----> Consumer A (reads P0, P1)
 ├ P1: [o2][o5][o8] ...  ┤
 └ P2: [o3][o6][o9] ...  ┘  -----> Consumer B (reads P2)

Same topic can also feed Consumer Group "analytics" INDEPENDENTLY (own offsets).
```

**Key insight:** partitions = unit of parallelism. Max useful consumers in a group = number of partitions. Different consumer groups each get the full stream.

### Installing Kafka (local, via Docker)

```bash
# docker-compose.yml (KRaft mode, no ZooKeeper)
# Then:
docker compose up -d
```

```yaml
# docker-compose.yml
services:
  kafka:
    image: apache/kafka:latest
    ports:
      - "9092:9092"
    environment:
      KAFKA_NODE_ID: 1
      KAFKA_PROCESS_ROLES: broker,controller
      KAFKA_LISTENERS: PLAINTEXT://:9092,CONTROLLER://:9093
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://localhost:9092
      KAFKA_CONTROLLER_QUORUM_VOTERS: 1@localhost:9093
      KAFKA_CONTROLLER_LISTENER_NAMES: CONTROLLER
      KAFKA_LISTENER_SECURITY_PROTOCOL_MAP: PLAINTEXT:PLAINTEXT,CONTROLLER:PLAINTEXT
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1
```

macOS alternative:

```bash
brew install kafka
```

### Kafka with Python (`kafka-python`)

```bash
pip install kafka-python
```

**Producer:**

```python
# producer.py
from kafka import KafkaProducer
import json

producer = KafkaProducer(
    bootstrap_servers=["localhost:9092"],
    value_serializer=lambda v: json.dumps(v).encode("utf-8"),
    key_serializer=lambda k: k.encode("utf-8") if k else None,
    acks="all",          # wait for all in-sync replicas (durable)
    retries=3,
)

# key ensures all events for one order land on the same partition (ordering)
for i in range(5):
    order = {"order_id": i, "amount": 100 + i}
    producer.send("orders", key=str(i), value=order)
    print("sent", order)

producer.flush()         # block until all messages are delivered
producer.close()
```

**Consumer (part of a consumer group):**

```python
# consumer.py
from kafka import KafkaConsumer
import json

consumer = KafkaConsumer(
    "orders",
    bootstrap_servers=["localhost:9092"],
    group_id="billing",              # consumer group
    auto_offset_reset="earliest",    # start from beginning if no committed offset
    enable_auto_commit=False,        # commit manually after processing
    value_deserializer=lambda v: json.loads(v.decode("utf-8")),
)

for message in consumer:
    print(f"partition={message.partition} offset={message.offset} value={message.value}")
    # ... process the message (idempotently!) ...
    consumer.commit()                # commit offset AFTER successful processing
```

**Delivery semantics:** commit *after* processing → at-least-once (may reprocess on crash, so make handlers idempotent). Commit *before* → at-most-once.

### Kafka CLI quick reference

```bash
# Create a topic with 3 partitions
kafka-topics.sh --create --topic orders --partitions 3 \
  --replication-factor 1 --bootstrap-server localhost:9092

kafka-topics.sh --describe --topic orders --bootstrap-server localhost:9092

# Console produce/consume
kafka-console-producer.sh --topic orders --bootstrap-server localhost:9092
kafka-console-consumer.sh --topic orders --from-beginning --bootstrap-server localhost:9092

# Inspect consumer group lag
kafka-consumer-groups.sh --describe --group billing --bootstrap-server localhost:9092
```

---

## Part 2: RabbitMQ

### RabbitMQ core concepts

RabbitMQ implements **AMQP**. Messages flow: **Producer → Exchange → (binding) → Queue → Consumer**.

- **Exchange** — receives messages from producers and routes them to queues based on rules.
- **Queue** — buffer that holds messages until consumed.
- **Binding** — a link between an exchange and a queue, often with a **routing key** pattern.
- **Routing key** — a label on the message used by the exchange to decide routing.
- **Acknowledgment** — consumer acks; unacked messages are re-queued if the consumer dies.

**Exchange types:**
- **Direct** — route to queues whose binding key exactly matches the routing key.
- **Topic** — route by wildcard patterns (`*` = one word, `#` = zero+ words), e.g. `logs.error.#`.
- **Fanout** — broadcast to all bound queues (ignores routing key) → pub/sub.
- **Headers** — route by message header attributes instead of routing key.

```
                          ┌── binding key "pdf" ──> [ Queue: pdf_jobs ] -> Consumer
Producer -> [ Exchange ] ─┤
   (routing key)          └── binding key "img" ──> [ Queue: img_jobs ] -> Consumer
```

### Installing RabbitMQ

```bash
# Docker (includes management UI at http://localhost:15672, guest/guest)
docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management

# macOS
brew install rabbitmq && brew services start rabbitmq

# Linux (Debian/Ubuntu)
sudo apt-get install rabbitmq-server && sudo systemctl start rabbitmq-server
```

### RabbitMQ with Python (`pika`)

```bash
pip install pika
```

**Simple work queue — Producer:**

```python
# send.py
import pika, json

conn = pika.BlockingConnection(pika.ConnectionParameters("localhost"))
channel = conn.channel()

# durable queue survives broker restart
channel.queue_declare(queue="tasks", durable=True)

for i in range(5):
    body = json.dumps({"task_id": i})
    channel.basic_publish(
        exchange="",                 # default (direct) exchange
        routing_key="tasks",         # goes to queue named "tasks"
        body=body,
        properties=pika.BasicProperties(delivery_mode=2),  # persistent message
    )
    print("sent", body)

conn.close()
```

**Worker — Consumer (with manual ack + fair dispatch):**

```python
# worker.py
import pika, json, time

conn = pika.BlockingConnection(pika.ConnectionParameters("localhost"))
channel = conn.channel()
channel.queue_declare(queue="tasks", durable=True)

# don't give a worker a new message until it acks the current one
channel.basic_qos(prefetch_count=1)

def callback(ch, method, properties, body):
    task = json.loads(body)
    print("processing", task)
    time.sleep(1)                                  # simulate work
    ch.basic_ack(delivery_tag=method.delivery_tag) # ack after success

channel.basic_consume(queue="tasks", on_message_callback=callback)
print("Waiting for messages. Ctrl+C to exit.")
channel.start_consuming()
```

**Pub/Sub with a fanout exchange:**

```python
# publisher
channel.exchange_declare(exchange="events", exchange_type="fanout")
channel.basic_publish(exchange="events", routing_key="", body=b"user_signed_up")

# subscriber — each gets its own exclusive queue bound to the exchange
result = channel.queue_declare(queue="", exclusive=True)
qname = result.method.queue
channel.queue_bind(exchange="events", queue=qname)
channel.basic_consume(queue=qname, on_message_callback=cb, auto_ack=True)
```

**Topic exchange (pattern routing):**

```python
channel.exchange_declare(exchange="logs", exchange_type="topic")
# routing key like "app.error.db"
channel.basic_publish(exchange="logs", routing_key="app.error.db", body=b"…")

# subscriber wants all errors:
channel.queue_bind(exchange="logs", queue=qname, routing_key="*.error.#")
```

---

## When to use which (decision guide)

**Use Kafka when you need:**
- High-throughput event streaming / log aggregation.
- Replayable history (reprocess events, event sourcing).
- Multiple independent consumer groups reading the same stream.
- Stream processing / analytics pipelines.
- Ordered records per key at scale.

**Use RabbitMQ when you need:**
- Traditional task/job queues (background workers).
- Complex routing (topic/fanout/headers, priorities).
- Request/reply (RPC) patterns.
- Per-message TTL, dead-letter queues, delayed delivery.
- Lower operational complexity for moderate volumes.

Many systems use **both**: RabbitMQ for commands/tasks, Kafka for event streams.

---

## Best Practices

- **Make consumers idempotent** — at-least-once delivery means duplicates happen.
- **Commit/ack after processing**, not before, to avoid message loss.
- **Use keys/partitions (Kafka)** to preserve ordering where it matters.
- **Set prefetch (RabbitMQ)** so slow workers don't hoard messages.
- **Use dead-letter queues** for messages that repeatedly fail.
- **Make messages self-describing** (schema/versioning; Avro/Protobuf + schema registry for Kafka).
- **Monitor consumer lag** (Kafka) and queue depth (RabbitMQ).
- **Persist / replicate** critical data (durable queues, `acks=all`, replication factor ≥ 3).
- **Keep messages small**; store large payloads elsewhere and pass a reference.

## Common Pitfalls

- Assuming exactly-once by default (it's usually at-least-once).
- Non-idempotent consumers causing duplicate side effects.
- Too few Kafka partitions → limited consumer parallelism.
- Auto-committing offsets/auto-ack before processing → lost messages on crash.
- Unbounded queue growth from slow/failing consumers.
- No dead-letter handling → poison messages block the queue.
- Ordering assumptions across partitions/queues (only guaranteed within one).

---

## Cheat Sheet

```text
KAFKA
  topic            named event log
  partition        parallel shard; ordering within it; = parallelism unit
  offset           position of a record in a partition
  consumer group   shares load; 1 partition -> 1 consumer in the group
  retention        keep data for time/size -> replay
  acks=all         durable writes
  key -> partition preserves per-key order

RABBITMQ
  exchange         routes messages (direct/topic/fanout/headers)
  queue            buffer of messages
  binding          exchange -> queue link (+ routing key)
  routing key      label used for routing
  ack / prefetch   confirm processing / fair dispatch
  DLX / TTL        dead-letter exchange / message expiry
```

---

## Interview Questions

**1. What problems does a message broker solve?**
It decouples producers from consumers, enables asynchronous processing, buffers traffic spikes (load leveling), improves resilience (messages persist if consumers are down), and lets you scale consumers independently.

**2. Kafka vs RabbitMQ — key differences?**
Kafka is a distributed, replayable event log where consumers pull and track offsets and data is retained for a period. RabbitMQ is a traditional broker that pushes messages, removes them after ack, and offers rich routing via exchanges. Kafka excels at high-throughput streaming; RabbitMQ at task queues and complex routing.

**3. What is a Kafka partition and why does it matter?**
A partition is an ordered, append-only shard of a topic. Partitions enable parallelism (each consumed by one consumer per group) and guarantee ordering within a partition. Choosing a good partition key preserves per-entity order.

**4. What is a consumer group?**
A set of consumers sharing a `group.id`. Kafka assigns each partition to exactly one consumer in the group, load-balancing consumption. Different groups each receive the full stream independently with their own offsets.

**5. What is an offset?**
The sequential position of a record within a partition. Consumers commit offsets to record progress, allowing them to resume after restarts and (in Kafka) to re-read/replay by resetting offsets.

**6. Explain RabbitMQ exchange types.**
Direct routes on exact routing-key match; Topic routes by wildcard patterns (`*`, `#`); Fanout broadcasts to all bound queues (pub/sub); Headers routes by message header attributes.

**7. What are delivery guarantees?**
At-most-once (may lose, no dup), at-least-once (no loss, possible dup — needs idempotent consumers), exactly-once (no loss, no dup — hardest, limited support). Most systems default to at-least-once.

**8. Why must consumers be idempotent?**
Because at-least-once delivery can reprocess the same message (e.g., after a crash before offset commit). Idempotent handling ensures duplicates don't cause double side effects like charging a card twice.

**9. How do you preserve message ordering?**
Kafka guarantees order within a partition, so route related messages to the same partition via a key. RabbitMQ preserves order within a single queue with a single consumer; parallel consumers can reorder.

**10. When would you choose Kafka over RabbitMQ?**
For high-volume event streaming, replayable event history, event sourcing, analytics pipelines, and when multiple independent services must read the same stream. RabbitMQ fits task queues, RPC, and complex per-message routing.

**11. What is consumer lag and why monitor it?**
Lag is the difference between the latest offset produced and the offset a consumer group has committed. Growing lag means consumers can't keep up; monitoring it signals the need to scale consumers or optimize processing.

**12. What is a dead-letter queue (DLQ)?**
A queue where messages are routed after repeated processing failures or expiry. It isolates "poison" messages so they don't block the main queue, enabling inspection and reprocessing.

**13. What does acknowledgment (ack) do and when should you ack?**
An ack tells the broker a message was successfully processed so it can be removed (RabbitMQ) or the offset advanced (Kafka). Ack/commit AFTER processing to avoid losing messages if the consumer crashes mid-work.

**14. How does Kafka achieve durability and fault tolerance?**
Partitions are replicated across brokers (leader + followers). Producers can require `acks=all` so writes are confirmed by all in-sync replicas. If a leader fails, a follower is promoted, so data isn't lost.

**15. What is `prefetch` / QoS in RabbitMQ?**
It limits how many unacknowledged messages a consumer can hold at once (`basic_qos(prefetch_count=1)`). This enables fair dispatch so fast workers get more work and slow ones aren't overwhelmed.
