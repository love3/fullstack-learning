# Microservices vs Monolith

> When to split a system into services, how they communicate, and how to keep
> the resulting distributed system observable and consistent.

---

## Table of contents
1. [Definitions](#1-definitions)
2. [Trade-offs](#2-trade-offs)
3. [When to choose which](#3-when-to-choose-which)
4. [Decomposition](#4-decomposition)
5. [Service communication](#5-service-communication)
6. [API gateway](#6-api-gateway)
7. [Service discovery](#7-service-discovery)
8. [Distributed transactions & the saga pattern](#8-distributed-transactions--the-saga-pattern)
9. [Observability](#9-observability)
10. [Deployment & data ownership](#10-deployment--data-ownership)
11. [Interview questions](#11-interview-questions)

---

## 1. Definitions

**Monolith:** one deployable unit containing all features; typically one
codebase and one database.

**Microservices:** many small, independently deployable services, each owning
its data and a bounded slice of the domain, communicating over the network.

```mermaid
flowchart TD
    subgraph Monolith
      M[Single app: Auth + Tasks + Billing + Notif] --> DBM[(Single DB)]
    end
    subgraph Microservices
      A[Auth svc] --> DA[(Auth DB)]
      T[Tasks svc] --> DT[(Tasks DB)]
      B[Billing svc] --> DBb[(Billing DB)]
      N[Notif svc] --> DN[(Notif DB)]
    end
```

> **Modular monolith:** one deployable, but with strict internal module
> boundaries. Often the best starting point — you get clean boundaries without
> distributed-systems pain, and can extract services later.

---

## 2. Trade-offs

| Dimension | Monolith | Microservices |
|-----------|----------|---------------|
| **Initial velocity** | ✅ fast to build | ❌ setup overhead |
| **Deployment** | one artifact | independent per service |
| **Scaling** | scale whole app | scale hot services only |
| **Tech diversity** | one stack | polyglot possible |
| **Team autonomy** | contention in one repo | teams own services |
| **Fault isolation** | one crash risks all | failures contained (if designed) |
| **Data consistency** | easy (ACID txns) | hard (distributed, eventual) |
| **Debugging** | single process, easy | distributed tracing needed |
| **Operational cost** | low | high (infra, CI/CD, observability) |
| **Latency** | in-process calls | network hops |

**Key insight:** microservices trade *code complexity* for *operational and
distributed-systems complexity*. You don't get their benefits for free — you pay
in infrastructure, tracing, and eventual-consistency handling.

---

## 3. When to choose which

```mermaid
flowchart TD
    Q1{Small team /<br/>early product?} -->|yes| Mono[Start with a modular monolith]
    Q1 -->|no| Q2{Clear bounded contexts<br/>+ independent scaling needs?}
    Q2 -->|no| Mono
    Q2 -->|yes| Q3{Mature CI/CD,<br/>observability, on-call?}
    Q3 -->|no| Mono
    Q3 -->|yes| Micro[Microservices for the parts that need it]
```

- **Start monolith** (or modular monolith) for new products — optimize for
  learning speed and simplicity.
- **Extract services** when you feel real pain: independent scaling, team
  contention, differing reliability/tech needs, or deploy coupling.
- **Conway's Law:** system structure mirrors org structure — align service
  boundaries with team boundaries.
- Beware the **distributed monolith**: services that must deploy together and
  call each other synchronously in tight loops — worst of both worlds.

---

## 4. Decomposition

Split along **business capabilities / bounded contexts** (Domain-Driven Design),
not technical layers.

```
Good (by capability):   Auth | Tasks | Billing | Notifications
Bad  (by tech layer):   UI service | "Business logic" service | DB service
```

### Techniques
- **Bounded contexts:** each service owns a coherent domain with its own
  ubiquitous language and data.
- **Database per service:** no shared DB; a service's data is private and
  accessed only via its API/events. This is what enables independent evolution.
- **Strangler fig pattern:** incrementally carve functionality out of a monolith
  behind a facade/gateway until the monolith is gone.

```mermaid
flowchart LR
    Client --> GW[Gateway / facade]
    GW -->|new routes| NS[New service]
    GW -->|legacy routes| Mono[Monolith]
    NS -. gradually replaces .-> Mono
```

---

## 5. Service communication

### Synchronous vs asynchronous
```mermaid
flowchart LR
    subgraph Sync
      A[Service A] -->|request/response<br/>REST/gRPC| B[Service B]
    end
    subgraph Async
      C[Service C] -->|publish event| BR[[Broker: Kafka/RabbitMQ]]
      BR --> D[Service D]
      BR --> E[Service E]
    end
```

| | Synchronous (REST/gRPC) | Asynchronous (events/messages) |
|---|------------------------|-------------------------------|
| Coupling | temporal (both must be up) | loose (fire-and-forget) |
| Latency | caller waits | non-blocking |
| Failure impact | cascades if not guarded | buffered by broker |
| Complexity | simpler mental model | eventual consistency, ordering |
| Use for | queries, immediate results | events, fan-out, decoupling |

### Resilience for sync calls
Timeouts, **retries with backoff + jitter**, **circuit breakers**, and
**bulkheads** (isolate resource pools) to prevent cascading failure.

```
Closed  --failures exceed threshold-->  Open  --after cooldown-->  Half-Open
   ^                                                                   |
   |------------------ success ----------------------------------------|
```

### Messaging patterns
- **Event notification** — "TaskCreated happened", consumers react.
- **Event-carried state transfer** — event includes data so consumers don't call back.
- **Pub/sub** — one event, many consumers.
- **Command** — directed "do this" message to one consumer.
- **Choreography vs orchestration** — see sagas below.

---

## 6. API gateway

A single entry point in front of services handling cross-cutting concerns.

```mermaid
flowchart LR
    Client --> GW[API Gateway]
    GW --> S1[Tasks svc]
    GW --> S2[Auth svc]
    GW --> S3[Billing svc]
    GW -. handles .- X[Auth, rate limit, routing,<br/>TLS, aggregation, caching]
```

Responsibilities: routing, authn/authz, rate limiting, TLS termination, request
aggregation, response caching, protocol translation (e.g. REST↔gRPC).

- **BFF (Backend for Frontend):** a gateway tailored per client type (web,
  mobile) that aggregates/shapes data for that client.
- **Caution:** don't let the gateway accumulate business logic — keep it thin.

---

## 7. Service discovery

Services have dynamic network locations (containers scale up/down). Discovery
lets callers find healthy instances.

```mermaid
flowchart LR
    S[Service instances] -->|register + heartbeat| R[(Registry: Consul/etcd/Eureka)]
    C[Caller] -->|lookup healthy instance| R
    C --> S
```

| Pattern | How |
|---------|-----|
| **Client-side discovery** | caller queries registry, picks an instance (load-balances itself). |
| **Server-side discovery** | caller hits a load balancer/gateway that resolves instances. |
| **DNS / platform-native** | Kubernetes Services + kube-dns; mesh sidecars (Istio/Linkerd). |

Health checks + heartbeats deregister dead instances. Service meshes push
discovery, retries, mTLS, and telemetry into sidecar proxies, out of app code.

---

## 8. Distributed transactions & the saga pattern

You can't use a single ACID transaction across service databases. Use **sagas**:
a sequence of local transactions with **compensating actions** on failure.

```mermaid
sequenceDiagram
    participant O as Order svc
    participant P as Payment svc
    participant I as Inventory svc
    O->>P: reserve payment
    P-->>O: ok
    O->>I: reserve stock
    I-->>O: FAILED (out of stock)
    O->>P: compensate (refund payment)
    Note over O,P: saga rolls back via compensation, not a global rollback
```

### Orchestration vs choreography
| | Orchestration | Choreography |
|---|---------------|--------------|
| Control | central orchestrator directs steps | services react to each other's events |
| Visibility | easy to see the flow | emergent, harder to trace |
| Coupling | orchestrator knows all | services only know events |
| Best for | complex, many-step workflows | simple, loosely-coupled flows |

### Supporting patterns
- **Outbox pattern:** persist state + event atomically, relay to broker (avoids
  dual-write). See [backend jobs](./backend-architecture.md#10-background-jobs).
- **Idempotent consumers:** handle at-least-once delivery safely (dedupe by
  message id).
- **Eventual consistency:** accept that data converges over time; design UX for it.

See [database CAP/consistency](./database-architecture.md#cappacelc) for the
theory behind why global ACID is infeasible across services.

---

## 9. Observability

Distributed systems fail in distributed ways. The **three pillars**:

```mermaid
flowchart LR
    L[Logs<br/>structured, correlated] 
    M[Metrics<br/>RED/USE, dashboards, alerts]
    T[Traces<br/>request across services]
    L --- M --- T
```

| Pillar | What | Tools |
|--------|------|-------|
| **Logs** | discrete events, structured JSON with trace/correlation ids | ELK, Loki |
| **Metrics** | aggregated numbers over time | Prometheus, Grafana |
| **Traces** | one request's path across services (spans) | OpenTelemetry, Jaeger, Zipkin |

- **Correlation/trace id** propagated across every hop ties logs+traces together.
- **RED metrics** (Rate, Errors, Duration) for services; **USE** (Utilization,
  Saturation, Errors) for resources.
- **SLI/SLO/SLA** + error budgets to make reliability measurable.
- **Health & readiness probes** for orchestrators.

---

## 10. Deployment & data ownership

- **CI/CD per service:** independent pipelines and release cadence.
- **Containers + orchestration:** Docker + Kubernetes for packaging/scaling.
- **Data ownership:** each service owns its schema; others get data via API or
  events, never direct DB access (prevents hidden coupling).
- **Contract testing** (e.g. Pact) guards against breaking consumers when a
  provider changes its API.
- **Versioned, backward-compatible events/APIs** during rolling deploys.

---

## 11. Interview questions

**Q1. When would you start with a monolith over microservices?**
Almost always for new products/small teams: faster to build, simpler to operate,
easier to change boundaries while the domain is still fuzzy. Prefer a *modular
monolith* to keep clean boundaries and enable later extraction.

**Q2. What real problems do microservices solve?**
Independent deployability and scaling, team autonomy at scale, fault isolation,
and tech diversity — for parts of the system that genuinely need them. They cost
operational and distributed-systems complexity.

**Q3. What is a distributed monolith and why is it bad?**
Services that must be deployed together, share a database, or call each other
synchronously in tight loops. You pay microservice costs (network, ops) without
the benefits (independence). Symptom of poor boundaries.

**Q4. How do you decide service boundaries?**
By business capability / DDD bounded context, aligned with team ownership
(Conway's Law), with a database per service. Avoid splitting by technical layer.

**Q5. Synchronous vs asynchronous communication — trade-offs?**
Sync (REST/gRPC) is simple and gives immediate results but creates temporal
coupling and cascading-failure risk. Async (events) decouples and buffers via a
broker but introduces eventual consistency, ordering, and delivery-semantics
complexity.

**Q6. How do you prevent cascading failures in synchronous calls?**
Timeouts, bounded retries with exponential backoff + jitter, circuit breakers,
bulkheads, and fallbacks/graceful degradation. Make retried calls idempotent.

**Q7. How do distributed transactions work without 2PC?**
Sagas: a series of local transactions, each with a compensating action to undo
prior steps on failure. Coordinated via orchestration (central) or choreography
(events). Combined with the outbox pattern and idempotent consumers.

**Q8. Orchestration vs choreography for sagas?**
Orchestration uses a central coordinator — clear, traceable, good for complex
flows, but couples to the orchestrator. Choreography is event-driven and loosely
coupled but harder to trace/reason about. Choose by workflow complexity.

**Q9. What is the outbox pattern and why is it needed?**
It solves the dual-write problem: within one DB transaction you write both the
state change and an event to an outbox table; a relay publishes events reliably.
Guarantees state and events stay consistent despite broker failures.

**Q10. What is an API gateway responsible for, and what should it NOT do?**
Routing, authn/authz, rate limiting, TLS termination, aggregation, caching,
protocol translation. It should NOT hold business logic — keep it thin to avoid
a new bottleneck/coupling point.

**Q11. How do you achieve observability in microservices?**
Logs (structured, correlated), metrics (RED/USE with alerts), and distributed
traces (OpenTelemetry) — all tied together by a propagated trace/correlation id,
plus SLOs and error budgets.

**Q12. How do services share data without sharing a database?**
Via APIs (synchronous queries) or events (async state transfer). Each service
owns its schema; consumers keep local read-optimized copies updated by events.
Direct cross-service DB access is forbidden as it recreates coupling.
