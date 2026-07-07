# Backend Architecture

> From "zero" (what is a controller) to "hero" (hexagonal architecture, DI,
> background jobs). Examples in Python (FastAPI/Flask-style) and TypeScript
> (Express/Nest-style). Pairs with [Clean Architecture & Layering](./clean-architecture-layering.md).

---

## Table of contents
1. [What backend architecture means](#1-what-backend-architecture-means)
2. [The demo Task app reference architecture](#2-the-demo-task-app-reference-architecture)
3. [Layered architecture](#3-layered-architecture-controller--service--repository)
4. [MVC](#4-mvc)
5. [Hexagonal / ports & adapters](#5-hexagonal--ports--adapters)
6. [Request lifecycle](#6-request-lifecycle)
7. [Dependency injection](#7-dependency-injection)
8. [Error handling](#8-error-handling)
9. [Configuration management](#9-configuration-management)
10. [Background jobs](#10-background-jobs)
11. [Project structure](#11-project-structure)
12. [Interview questions](#12-interview-questions)

---

## 1. What backend architecture means

Backend architecture organizes server code so business logic is **testable,
swappable, and independent of frameworks/databases**. Core goals:

- **Separation of concerns** — HTTP, business rules, and persistence are distinct.
- **Testability** — business logic runs without a web server or real DB.
- **Replaceability** — swap Postgres for MySQL, REST for gRPC, with local changes.
- **Observability & resilience** — errors, logs, metrics, and retries are first-class.

---

## 2. The demo Task app reference architecture

The demo project in this repo is a **layered REST API with an SPA frontend**.
This is the canonical shape you should be able to draw and explain end-to-end.

```mermaid
flowchart LR
    SPA[Frontend SPA<br/>React] -->|REST/JSON over HTTPS| C[Controller / Router]
    subgraph API["Backend API (single deployable)"]
      C --> SVC[Service layer<br/>business rules]
      SVC --> REPO[Repository<br/>data access]
      REPO --> DB[(Database)]
    end
```

ASCII:

```
[SPA] --REST/JSON--> [Controller] --> [Service] --> [Repository] --> [(DB)]
        (HTTP)          validate       business        SQL/ORM
                        map DTOs        rules
```

**Responsibilities per layer (Task app):**

| Layer | Task app example | Knows about |
|-------|------------------|-------------|
| **Controller** | `POST /tasks` parses body, returns 201 + JSON | HTTP, DTOs |
| **Service** | "a task can't be completed twice", emits events | domain rules |
| **Repository** | `INSERT INTO tasks ...` / ORM query | the DB |
| **Model/Entity** | `Task { id, title, done, createdAt }` | nothing external |

Data flows **down** as calls and **up** as return values; each layer depends
only on the one directly below (or on an interface — see hexagonal).

---

## 3. Layered architecture (controller → service → repository)

The most common and pragmatic backend structure.

```mermaid
flowchart TD
    HTTP[[HTTP request]] --> Controller
    Controller -->|DTO / validated input| Service
    Service -->|domain calls| Repository
    Repository -->|SQL / ORM| DB[(Database)]
    Repository -->|entities| Service
    Service -->|response DTO| Controller
    Controller -->|JSON + status| HTTP2[[HTTP response]]
```

### Controller (a.k.a. handler/router)
Thin. Translates HTTP ↔ application. **No business logic.**

```python
# FastAPI controller for the Task app
from fastapi import APIRouter, Depends, HTTPException, status

router = APIRouter(prefix="/tasks")

@router.post("", status_code=status.HTTP_201_CREATED, response_model=TaskDTO)
def create_task(body: CreateTaskDTO, svc: TaskService = Depends(get_task_service)):
    try:
        task = svc.create(title=body.title)
        return TaskDTO.from_entity(task)
    except ValidationError as e:
        raise HTTPException(status_code=422, detail=str(e))
```

### Service (a.k.a. use-case / application layer)
Holds business rules, orchestrates repositories, manages transactions, emits
events. **Framework-agnostic** — no `Request`/`Response` here.

```python
class TaskService:
    def __init__(self, repo: TaskRepository, events: EventBus):
        self._repo = repo
        self._events = events

    def create(self, title: str) -> Task:
        if not title.strip():
            raise ValidationError("title required")
        task = Task.new(title=title)
        self._repo.add(task)
        self._events.publish(TaskCreated(task.id))   # e.g. enqueue a notification
        return task

    def complete(self, task_id: str) -> Task:
        task = self._repo.get(task_id) or raise_not_found(task_id)
        task.complete()          # domain rule lives on the entity: can't complete twice
        self._repo.update(task)
        return task
```

### Repository
Abstracts persistence behind a **collection-like interface**. Business code
never sees SQL.

```python
from typing import Protocol, Optional

class TaskRepository(Protocol):        # interface (port)
    def add(self, task: Task) -> None: ...
    def get(self, task_id: str) -> Optional[Task]: ...
    def update(self, task: Task) -> None: ...
    def list(self) -> list[Task]: ...

class SqlAlchemyTaskRepository:        # concrete adapter
    def __init__(self, session): self._s = session
    def add(self, task): self._s.add(TaskRow.from_entity(task)); self._s.flush()
    def get(self, task_id):
        row = self._s.get(TaskRow, task_id)
        return row.to_entity() if row else None
    # ...
```

### Why layer?
- Swap DB (repo) or transport (controller) without touching the service.
- Unit-test the service with an **in-memory repo** — no DB needed.
- Enforces a single place for each concern.

**Anti-patterns:** "fat controllers" (logic in handlers), "anemic services" that
just pass through, and repositories leaking ORM query objects to services.

---

## 4. MVC

**Model-View-Controller** predates layering and maps onto it:

```
Model      → domain + data (entities, repositories)
View       → response representation (JSON serializer, or server templates)
Controller → handles input, calls model, selects view
```

```mermaid
flowchart LR
    U[User] --> C[Controller]
    C --> M[Model]
    M --> C
    C --> V[View]
    V --> U
```

In an API, the "View" is typically JSON serialization (DTOs). In server-rendered
apps (Rails, Django, Spring MVC) it's an HTML template. MVC and layered
architecture are complementary, not competing: MVC describes the web tier;
layering adds service/repository beneath the controller.

---

## 5. Hexagonal / ports & adapters

Also called **Ports and Adapters** (Alistair Cockburn). The application core is
isolated; everything external plugs in through **ports** (interfaces)
implemented by **adapters**.

```mermaid
flowchart TD
    subgraph Core["Application Core (domain + use-cases)"]
      UC[Use cases]
      P1{{Port: TaskRepository}}
      P2{{Port: NotificationSender}}
      UC --- P1
      UC --- P2
    end
    REST[REST adapter] -->|drives| UC
    CLI[CLI adapter] -->|drives| UC
    P1 --> PG[(Postgres adapter)]
    P2 --> Email[Email adapter]
```

- **Driving (primary) adapters** call *into* the core: REST controller, CLI, gRPC,
  a test harness.
- **Driven (secondary) adapters** are called *by* the core: DB repo, email,
  message queue.
- **Ports** are interfaces owned by the core. **Dependencies point inward** — the
  core never imports adapters.

**Benefit:** the same use-case is exercised by an HTTP request in prod and a
plain function call in a unit test. Compare with the layered model: hexagonal
generalizes "repository" into "any external dependency behind a port."

---

## 6. Request lifecycle

What actually happens when the SPA calls `POST /tasks`:

```mermaid
sequenceDiagram
    participant B as Browser (SPA)
    participant M as Middleware chain
    participant C as Controller
    participant S as Service
    participant R as Repository
    participant D as Database
    B->>M: POST /tasks (JSON, JWT)
    M->>M: TLS termination, logging, auth, rate limit, body parse, validation
    M->>C: validated DTO + auth context
    C->>S: svc.create(title)
    S->>R: repo.add(task)  (within a transaction)
    R->>D: INSERT ...
    D-->>R: ok
    R-->>S: task
    S-->>C: task
    C-->>B: 201 Created + JSON + Location header
```

### Middleware pipeline (order matters)
```
request → [request-id] → [logger] → [CORS] → [auth] → [rate-limit]
        → [body parse] → [validation] → [controller] → [error handler] → response
```

```ts
// Express-style middleware chain
app.use(requestId());
app.use(logger());
app.use(cors(corsOptions));
app.use(authenticate);      // sets req.user or 401
app.use(rateLimit);
app.use(express.json());
app.use('/tasks', tasksRouter);
app.use(errorHandler);      // last: catches thrown errors -> JSON error body
```

Cross-cutting concerns (auth, logging, tracing, rate limiting) live in
middleware so controllers stay focused.

---

## 7. Dependency injection

**DI** = give a component its dependencies from outside rather than constructing
them internally. Enables swapping implementations (real DB vs fake) and testing.

```mermaid
flowchart LR
    Container[DI Container / Composition root] --> Repo
    Container --> Events
    Repo --> Service
    Events --> Service
    Service --> Controller
```

### Manual DI (composition root)
```python
# composition_root.py — wire everything in ONE place at startup
def build_task_service(session) -> TaskService:
    repo = SqlAlchemyTaskRepository(session)
    events = InMemoryEventBus()
    return TaskService(repo=repo, events=events)
```

### Framework DI
```ts
// NestJS uses decorators + an IoC container
@Injectable()
export class TaskService {
  constructor(
    @Inject('TaskRepository') private readonly repo: TaskRepository,
    private readonly events: EventBus,
  ) {}
}
```

```python
# FastAPI uses Depends() for request-scoped injection
def get_task_service(session = Depends(get_session)) -> TaskService:
    return TaskService(SqlAlchemyTaskRepository(session), get_event_bus())
```

**Benefits:** loose coupling, testability (inject fakes/mocks), single
composition root, clear dependency graph. See [DI in design-patterns](./design-patterns.md).

---

## 8. Error handling

### Principles
- **Fail fast** with clear, typed errors; **don't leak internals** to clients.
- Distinguish **expected** (validation, not-found, conflict) from **unexpected**
  (bugs, downstream outages).
- Map domain errors → HTTP status in **one** place (error middleware).
- Use a **consistent error envelope** (see [API design](./api-design.md#error-format)).

```mermaid
flowchart TD
    S[Service throws domain error] --> H{Error handler}
    H -->|ValidationError| E422[422 Unprocessable Entity]
    H -->|NotFoundError| E404[404 Not Found]
    H -->|ConflictError| E409[409 Conflict]
    H -->|Unknown| E500[500 + log + alert]
```

```python
# Domain errors are transport-agnostic
class AppError(Exception): status = 500; code = "internal_error"
class ValidationError(AppError): status = 422; code = "validation_error"
class NotFoundError(AppError):  status = 404; code = "not_found"
class ConflictError(AppError):  status = 409; code = "conflict"

# Single translation layer (FastAPI exception handler)
@app.exception_handler(AppError)
def handle_app_error(_req, err: AppError):
    return JSONResponse(status_code=err.status,
        content={"error": {"code": err.code, "message": str(err)}})
```

**Retries & resilience:** for calls to downstream services use timeouts,
bounded retries with **exponential backoff + jitter**, and **circuit breakers**
to avoid cascading failures. Make retried operations **idempotent**.

---

## 9. Configuration management

### The 12-Factor rule
Store config in the **environment**, not in code. Separate config (per
environment) from build artifacts (identical across environments).

```mermaid
flowchart LR
    ENV[Env vars / secrets manager] --> CFG[Typed config object]
    CFG --> App[Application]
```

```python
# Typed, validated config loaded once at startup (pydantic-settings)
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    database_url: str
    redis_url: str = "redis://localhost:6379/0"
    log_level: str = "INFO"
    jwt_issuer: str
    class Config: env_file = ".env"

settings = Settings()   # fails fast if required vars are missing
```

### Guidelines
- **Never commit secrets.** Use a secrets manager (Vault, AWS/GCP Secrets
  Manager, K8s Secrets) — see [security](./security.md#secrets-management).
- **Validate at boot** so misconfig fails immediately, not at 3am.
- **Feature flags** for progressive rollout and kill-switches.
- Separate config levels: defaults → per-env overrides → runtime secrets.

---

## 10. Background jobs

Move slow/async work (emails, image processing, report generation) off the
request path so responses stay fast.

```mermaid
flowchart LR
    API[API request] -->|enqueue job| Q[[Queue: Redis/RabbitMQ/SQS]]
    Q --> W1[Worker 1]
    Q --> W2[Worker 2]
    W1 --> DB[(DB / external services)]
    Sched[Scheduler / cron] -->|periodic| Q
```

```python
# Celery task producer/consumer
@celery_app.task(bind=True, max_retries=3)
def send_task_created_email(self, task_id: str):
    try:
        email.send(build_notification(task_id))
    except TransientError as e:
        raise self.retry(exc=e, countdown=2 ** self.request.retries)  # backoff
```

### Concepts
| Concept | Why it matters |
|---------|----------------|
| **Idempotency** | Jobs may run more than once (at-least-once delivery). Design them to be safe to repeat. |
| **Dead-letter queue (DLQ)** | Park messages that keep failing for inspection. |
| **Visibility timeout / ack** | Re-deliver if a worker crashes mid-job. |
| **Scheduled/cron jobs** | Periodic tasks (cleanup, digests). |
| **Priority / rate limiting** | Protect downstream services. |
| **Outbox pattern** | Atomically persist state + "to-send" event in the same DB transaction, then relay — avoids lost/duplicate events. |

For sync vs async communication trade-offs see
[microservices](./microservices-vs-monolith.md#service-communication).

---

## 11. Project structure

A layered Python API (mirrors the Task app):

```
app/
├── main.py                 # app factory, wires router + middleware
├── config.py               # typed settings
├── api/                    # controllers (transport layer)
│   ├── deps.py             # DI providers (get_task_service, get_session)
│   ├── errors.py           # exception handlers -> error envelope
│   └── routers/
│       └── tasks.py        # POST/GET /tasks
├── services/               # application/business layer
│   └── task_service.py
├── domain/                 # entities + domain errors + ports
│   ├── task.py             # Task entity with rules (complete(), etc.)
│   └── repositories.py     # TaskRepository Protocol (port)
├── infra/                  # adapters (driven)
│   ├── db/
│   │   ├── models.py       # ORM tables (TaskRow)
│   │   └── repositories.py # SqlAlchemyTaskRepository
│   ├── queue/              # celery/worker setup
│   └── cache/              # redis client
├── workers/                # background job definitions
└── tests/
    ├── unit/               # service tests with in-memory repo
    └── integration/        # API + DB tests
```

TypeScript/Nest equivalent groups by module (`tasks.controller.ts`,
`tasks.service.ts`, `tasks.repository.ts`, `task.entity.ts`).

**Dependency direction:** `api → services → domain ← infra`. The domain depends
on nothing; infra implements domain ports. This is the [clean architecture
dependency rule](./clean-architecture-layering.md#the-dependency-rule).

---

## 12. Interview questions

**Q1. Walk me through what happens on `POST /tasks` in a layered API.**
TLS terminates at the LB; middleware runs (request-id, logging, CORS, auth,
rate limit, body parse, validation); the controller maps the DTO and calls the
service; the service applies rules and calls the repository within a
transaction; the repository executes SQL; results bubble back and the
controller returns 201 + JSON (+ `Location`). Errors are translated to status
codes in one error handler.

**Q2. What belongs in a controller vs a service vs a repository?**
Controller: HTTP concerns (parse, validate, status codes, serialization).
Service: business rules, orchestration, transactions, events. Repository: data
access behind an interface. Business logic must not live in controllers or
repositories.

**Q3. What is hexagonal architecture and how does it differ from layering?**
Ports & adapters isolates a framework-agnostic core; external systems plug in
via ports (interfaces) implemented by adapters, with dependencies pointing
inward. It generalizes the repository idea to *any* external dependency and
distinguishes driving (inbound) from driven (outbound) adapters. Layering is a
simpler, mostly top-down special case.

**Q4. Why use dependency injection? Give a concrete testing benefit.**
DI supplies dependencies from outside, decoupling components from concrete
implementations. Benefit: inject an in-memory repository to unit-test a service
with no database — fast, deterministic tests.

**Q5. How do you design error handling in an API?**
Typed, transport-agnostic domain errors thrown by the core; one middleware maps
them to HTTP status + a consistent error envelope; expected vs unexpected are
distinguished; internals never leak; unexpected errors are logged/alerted and
returned as 500. Add timeouts, backoff+jitter retries, and circuit breakers for
downstream calls.

**Q6. Where should configuration and secrets live?**
Config in the environment (12-factor), loaded into a typed object validated at
boot. Secrets in a secrets manager (Vault/cloud/K8s), never committed. Separate
defaults → per-env overrides → runtime secrets; use feature flags for rollout.

**Q7. When do you move work to a background job, and what must you handle?**
When work is slow, retryable, or non-critical to the response (emails, media,
reports). Handle idempotency (at-least-once delivery), retries with backoff,
DLQs, visibility timeouts/acks, and use the outbox pattern to avoid lost/dup
events.

**Q8. What is the outbox pattern and what problem does it solve?**
Within the same DB transaction that changes state, insert an event row into an
"outbox" table; a relay publishes those rows to the broker. This avoids the
dual-write problem where a DB commit succeeds but the event publish fails (or
vice-versa), guaranteeing state and events stay consistent.

**Q9. What's an anemic service, and why is it a smell?**
A service that only forwards calls to the repository with no real logic, pushing
business rules into controllers or the DB. It defeats the purpose of the service
layer; rules become scattered and hard to test.

**Q10. How does MVC relate to layered architecture?**
MVC describes the web tier (controller handles input, model holds data/logic,
view renders output/JSON). Layering adds service and repository beneath the
controller. They compose rather than compete.

**Q11. How would you make the Task app's `complete task` operation safe under
retries and concurrency?**
Make it idempotent (completing an already-complete task is a no-op or returns
409), guard with optimistic locking (version column) or a DB constraint, and
wrap in a transaction so state + emitted events are atomic (outbox).

**Q12. Why keep the domain layer free of framework/ORM imports?**
So business logic is portable and testable without infrastructure, and so you
can swap frameworks/DBs by changing only adapters. It enforces the dependency
rule and keeps the core stable while the edges change.
