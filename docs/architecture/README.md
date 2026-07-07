# Software Architecture — Zero to Hero

A comprehensive, self-study guide to **fullstack software architecture** covering
both **frontend** and **backend**, intended for interview preparation and for
building real systems. Each document is self-contained, uses diagrams
(ASCII + [Mermaid](https://mermaid.js.org/)), includes code examples in
Python / JavaScript / TypeScript, and ends with a set of **interview questions
with answers**.

---

## How to use this guide

1. **Skim the index below** and pick the area you are weakest in.
2. Read top-to-bottom the first time — each doc builds concepts progressively
   from fundamentals ("zero") to advanced trade-offs ("hero").
3. Re-read only the **Interview questions** section before an interview.
4. Cross-reference: many topics link to each other (e.g. caching ↔ scalability).

> Mermaid diagrams render on GitHub, GitLab, VS Code (with an extension), and
> most modern Markdown viewers. If yours does not render them, the ASCII
> diagrams alongside convey the same idea.

---

## Index

### Foundations
| # | Document | What you'll learn |
|---|----------|-------------------|
| 1 | [Frontend Architecture](./frontend-architecture.md) | Component models, state management, rendering strategies (CSR/SSR/SSG/ISR), micro-frontends, module federation, folder structure, design systems, performance. |
| 2 | [Backend Architecture](./backend-architecture.md) | Layered architecture (controller/service/repository), hexagonal/ports-and-adapters, MVC, request lifecycle, dependency injection, error handling, config, background jobs. |
| 3 | [Clean Architecture & Layering](./clean-architecture-layering.md) | Clean/Onion architecture, the dependency rule, entities/use-cases/adapters, testability, trade-offs. |

### API & Communication
| # | Document | What you'll learn |
|---|----------|-------------------|
| 4 | [API Design](./api-design.md) | REST maturity, resource modeling, versioning, pagination, filtering, idempotency, status codes, error format, OpenAPI, REST vs GraphQL vs gRPC, rate limiting. |
| 5 | [Microservices vs Monolith](./microservices-vs-monolith.md) | Trade-offs, decomposition, sync/async communication, API gateway, service discovery, saga/distributed transactions, observability. |

### Data & Scale
| # | Document | What you'll learn |
|---|----------|-------------------|
| 6 | [Scalability & Performance](./scalability-performance.md) | Vertical vs horizontal scaling, load balancing, statelessness, CDN, read replicas, sharding, async processing, back-pressure, capacity estimation. |
| 7 | [Caching Strategies](./caching-strategies.md) | Cache layers, cache-aside/read-through/write-through/write-behind, invalidation, TTL, Redis patterns, CDN & HTTP caching. |
| 8 | [Database Architecture](./database-architecture.md) | SQL vs NoSQL, normalization vs denormalization, indexing, replication, sharding/partitioning, CAP/PACELC, transactions/isolation, event sourcing & CQRS. |

### Cross-cutting
| # | Document | What you'll learn |
|---|----------|-------------------|
| 9 | [Security](./security.md) | AuthN vs AuthZ, sessions/JWT/OAuth2/OIDC, OWASP Top 10 with mitigations, TLS, secrets, CORS/CSRF/XSS/SQLi, rate limiting. |
| 10 | [Design Patterns & SOLID](./design-patterns.md) | GoF essentials (singleton, factory, strategy, observer, adapter, decorator, repository, DI) with code + SOLID principles. |

---

## The big picture: a fullstack request

The documents describe one coherent system. A demo **Task app** in this repo
implements exactly this shape: a **frontend SPA → REST API → service layer →
repository → database**.

```mermaid
flowchart LR
    U[User / Browser] -->|HTTPS| CDN[CDN / Edge cache]
    CDN --> LB[Load balancer]
    LB --> FE[SPA static assets]
    U -->|REST/JSON| GW[API gateway]
    GW --> API[Backend API]
    subgraph Backend
      API --> SVC[Service layer]
      SVC --> REPO[Repository]
      REPO --> DB[(Database)]
      SVC --> CACHE[(Redis cache)]
      SVC --> MQ[[Message queue]]
      MQ --> WORK[Background workers]
    end
```

ASCII version:

```
Browser ──HTTPS──> CDN ──> Load Balancer ──> SPA assets
   │
   └──REST/JSON──> API Gateway ──> API ──> Service ──> Repository ──> DB
                                     │        │
                                     │        └──> Cache (Redis)
                                     └──> Queue ──> Workers
```

---

## Recommended learning order

```
1. Frontend Architecture   ┐
2. Backend Architecture    ├─ build a mental model of the full request path
3. Clean Architecture      ┘
4. API Design              ┐
5. Microservices vs Mono   ┘─ how services talk
6. Database Architecture   ┐
7. Caching Strategies      ├─ data at scale
8. Scalability & Perf      ┘
9. Security                ┐
10. Design Patterns        ┘─ cross-cutting craftsmanship
```

---

## Glossary (quick reference)

| Term | Meaning |
|------|---------|
| **CSR/SSR/SSG/ISR** | Client-Side / Server-Side / Static-Site / Incremental Static Rendering |
| **DI** | Dependency Injection |
| **DTO** | Data Transfer Object |
| **CAP/PACELC** | Consistency-Availability-Partition theorem / its latency extension |
| **CQRS** | Command Query Responsibility Segregation |
| **SLA/SLO/SLI** | Service Level Agreement / Objective / Indicator |
| **RPS/QPS** | Requests / Queries Per Second |
| **p50/p95/p99** | Latency percentiles |
| **IdP** | Identity Provider |

---

*Author's note:* prefer understanding **trade-offs** over memorizing
definitions. Interviewers reward "it depends, because…" backed by concrete
reasoning far more than a rote answer.
