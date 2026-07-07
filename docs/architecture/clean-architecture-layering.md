# Clean Architecture & Layering

> How to structure an application so business rules are independent of
> frameworks, databases, and UI — maximizing testability and adaptability.
> Complements [backend architecture](./backend-architecture.md) and
> [design patterns](./design-patterns.md).

---

## Table of contents
1. [The core idea](#1-the-core-idea)
2. [The dependency rule](#2-the-dependency-rule)
3. [The layers: entities, use-cases, adapters, frameworks](#3-the-layers)
4. [Onion vs Hexagonal vs Clean](#4-onion-vs-hexagonal-vs-clean)
5. [Crossing boundaries](#5-crossing-boundaries)
6. [Worked example: the Task app](#6-worked-example-the-task-app)
7. [Testing benefits](#7-testing-benefits)
8. [Trade-offs & when to use](#8-trade-offs--when-to-use)
9. [Interview questions](#9-interview-questions)

---

## 1. The core idea

Clean Architecture (Robert C. Martin), Onion Architecture (Jeffrey Palermo), and
Hexagonal/Ports-and-Adapters (Alistair Cockburn) are variations of one idea:

> **Business rules are the center. Everything else — UI, database, frameworks,
> external services — is a replaceable detail that depends on the center, never
> the other way around.**

```mermaid
flowchart TD
    subgraph Rings["Concentric rings (dependencies point inward)"]
      E[Entities<br/>enterprise rules]
      U[Use cases<br/>application rules]
      A[Interface adapters<br/>controllers, gateways, presenters]
      F[Frameworks & drivers<br/>web, DB, UI, devices]
    end
    F --> A --> U --> E
```

The database and web framework are **plugins** to your application, not its
foundation. This flips the traditional "database at the center" mindset.

---

## 2. The dependency rule

**Source-code dependencies point only inward.** Inner layers know nothing about
outer layers.

```
   ┌────────────────────────────────────────────┐
   │ Frameworks & Drivers (web, DB, UI)           │  outermost, volatile
   │   ┌──────────────────────────────────────┐   │
   │   │ Interface Adapters (controllers, repos)│   │
   │   │   ┌──────────────────────────────┐     │   │
   │   │   │ Use Cases (application logic) │     │   │
   │   │   │   ┌──────────────────────┐    │     │   │
   │   │   │   │ Entities (core rules) │    │     │   │  innermost, stable
   │   │   │   └──────────────────────┘    │     │   │
   │   │   └──────────────────────────────┘     │   │
   │   └──────────────────────────────────────┘   │
   └────────────────────────────────────────────┘
              dependencies point ───────►  inward only
```

- **Entities** don't import use-cases; use-cases don't import controllers;
  nothing inner imports a framework.
- When an inner layer must call outward (e.g. a use-case needs to save data), it
  depends on an **interface it defines** (a *port*), implemented by an outer
  layer. This is the **Dependency Inversion Principle** (see
  [SOLID](./design-patterns.md#2-solid-principles)) applied architecturally.

```mermaid
flowchart LR
    UC[Use case] -->|calls| Port{{Repository port<br/>defined in inner layer}}
    Adapter[DB adapter<br/>outer layer] -.implements.-> Port
```

Control flows outward (use-case → DB) but the *dependency* points inward
(adapter → port). This inversion is the crux of the whole style.

---

## 3. The layers

### 1. Entities (enterprise business rules)
The most stable code: core domain objects and rules that would exist even
without this application.

```python
from dataclasses import dataclass, field
from datetime import datetime

@dataclass
class Task:
    id: str
    title: str
    done: bool = False
    created_at: datetime = field(default_factory=datetime.utcnow)

    def complete(self) -> None:
        if self.done:                          # invariant enforced in the entity
            raise ValueError("task already completed")
        self.done = True
```
No framework, ORM, or HTTP imports. Pure domain.

### 2. Use cases (application business rules)
Application-specific workflows that orchestrate entities. Define the **ports**
(interfaces) they need.

```python
from typing import Protocol

class TaskRepository(Protocol):        # port — owned by the inner layer
    def add(self, task: Task) -> None: ...
    def get(self, id: str) -> Task | None: ...

class CreateTask:                      # a use-case / interactor
    def __init__(self, repo: TaskRepository):
        self._repo = repo
    def execute(self, title: str) -> Task:
        if not title.strip():
            raise ValueError("title required")
        task = Task(id=new_id(), title=title)
        self._repo.add(task)
        return task
```

### 3. Interface adapters
Translate between the use-case world and the outside: controllers/presenters
(HTTP ↔ use-case) and gateways/repositories (use-case port ↔ DB).

```python
# Controller: adapts HTTP to the use case (an outer detail)
@router.post("/tasks", status_code=201)
def create_task(body: CreateTaskDTO, uc: CreateTask = Depends(build_create_task)):
    task = uc.execute(title=body.title)
    return TaskDTO.from_entity(task)          # presenter: entity -> response DTO

# Gateway: implements the inner port using an ORM (an outer detail)
class SqlTaskRepository:
    def __init__(self, session): self._s = session
    def add(self, task: Task) -> None:
        self._s.add(TaskRow.from_entity(task))
    def get(self, id): 
        row = self._s.get(TaskRow, id)
        return row.to_entity() if row else None
```

### 4. Frameworks & drivers
The outermost ring: web framework, ORM, DB, message broker, UI. Glue code, kept
thin. Swappable without touching inner layers.

| Layer | Changes when… | Depends on |
|-------|--------------|------------|
| Entities | core business rules change | nothing |
| Use cases | app features change | entities |
| Adapters | I/O format/tech changes | use cases + entities |
| Frameworks | you swap tools/vendors | adapters |

---

## 4. Onion vs Hexagonal vs Clean

All three enforce the same dependency rule with different vocabulary:

```mermaid
flowchart TD
    subgraph Clean
      c1[Entities] --> c2[Use cases] --> c3[Adapters] --> c4[Frameworks]
    end
    subgraph Onion
      o1[Domain model] --> o2[Domain services] --> o3[App services] --> o4[Infrastructure]
    end
    subgraph Hexagonal
      h1[Application core] --- h2[Ports] --- h3[Adapters: driving + driven]
    end
```

| Style | Emphasis | Vocabulary |
|-------|----------|------------|
| **Clean** | concentric rings + dependency rule | entities, use-cases, adapters |
| **Onion** | domain at center, infra outside | domain/app services, infrastructure |
| **Hexagonal** | symmetric ports & adapters | driving/driven adapters, ports |

Pick the vocabulary your team knows — the **principle (dependencies point toward
stable business rules)** is what matters. See
[hexagonal in backend](./backend-architecture.md#5-hexagonal--ports--adapters).

---

## 5. Crossing boundaries

- **DTOs at boundaries:** don't leak entities to the web or DB layer directly;
  map to DTOs/rows. Prevents outer concerns (serialization, ORM annotations)
  from creeping into the domain.
- **Dependency inversion at the boundary:** inner layer defines the interface;
  outer layer implements it. Wire concrete implementations at a **composition
  root** (see [DI](./design-patterns.md#10-dependency-injection)).
- **Data flows both ways, dependencies one way:** a controller passes input data
  inward and receives output data back, but the *source-code dependency* still
  points inward (controller → use-case).

```mermaid
flowchart LR
    Req[HTTP request] --> Ctl[Controller] --> UC[Use case] --> Ent[Entities]
    Ent --> UC --> Ctl --> Resp[HTTP response]
    UC --> Port{{Port}}
    Repo[DB adapter] -.implements.-> Port
```

---

## 6. Worked example: the Task app

Mapping the demo Task app (SPA → REST → service → repository → DB) onto clean
architecture:

```
Frameworks/Drivers   :  React SPA, FastAPI, SQLAlchemy, Postgres
Interface Adapters   :  tasks router (controller), TaskDTO (presenter),
                        SqlTaskRepository (gateway)
Use Cases            :  CreateTask, CompleteTask, ListTasks  + TaskRepository port
Entities             :  Task (with complete() invariant)
```

```mermaid
flowchart TD
    SPA[React SPA] --> Ctl[Tasks Controller]
    Ctl --> UC[CreateTask / CompleteTask use cases]
    UC --> Ent[Task entity]
    UC --> Port{{TaskRepository port}}
    Repo[SqlTaskRepository] -.implements.-> Port
    Repo --> DB[(Postgres)]
```

**Directory sketch** (mirrors the [backend structure](./backend-architecture.md#11-project-structure)):
```
domain/        # entities + ports (Task, TaskRepository)         ← inner, stable
usecases/      # CreateTask, CompleteTask, ListTasks
adapters/
  web/         # controllers, DTOs, presenters
  db/          # SqlTaskRepository, ORM models
main.py        # composition root: wires FastAPI + repo into use cases
```

Result: you could replace FastAPI with Flask, or Postgres with MongoDB, by
rewriting only `adapters/` and `main.py` — `domain/` and `usecases/` stay
untouched.

---

## 7. Testing benefits

Clean architecture makes the valuable logic (entities + use-cases)
**framework-free and fast to test**.

```mermaid
flowchart LR
    Test[Unit test] --> UC[Use case]
    UC --> FakeRepo[In-memory repo fake]
    UC --> Ent[Real entities]
```

```python
def test_create_task_rejects_blank_title():
    repo = InMemoryTaskRepository()        # fake adapter, no DB
    uc = CreateTask(repo)
    with pytest.raises(ValueError):
        uc.execute(title="   ")

def test_create_task_persists():
    repo = InMemoryTaskRepository()
    task = CreateTask(repo).execute(title="Ship")
    assert repo.get(task.id).title == "Ship"
```

### Test pyramid alignment
```
        /\        E2E (few): SPA -> API -> DB, slow, high confidence
       /  \
      /----\      Integration (some): adapters + real DB
     /      \
    /--------\    Unit (many): entities + use-cases with fakes — fast
```
Because business rules don't depend on the framework/DB, most tests are fast
unit tests with in-memory fakes; you need fewer slow integration/E2E tests.

---

## 8. Trade-offs & when to use

### Benefits
- **Independence:** swap DB, web framework, or UI with localized changes.
- **Testability:** core logic tested without infrastructure.
- **Longevity:** business rules stay stable while volatile details churn.
- **Clear boundaries:** teams reason about one layer at a time.

### Costs
- **Boilerplate:** more interfaces, DTOs, and mapping code.
- **Indirection:** more files/layers to navigate; steeper onboarding.
- **Over-engineering risk:** overkill for simple CRUD or short-lived apps.

### When to use
```
Use it for:      long-lived apps, complex/valuable domain logic, multiple
                 interfaces (web+mobile+API), teams needing clear boundaries,
                 anticipated tech changes.
Skip/lighten:    simple CRUD, prototypes, tiny scripts, throwaway tools —
                 a pragmatic layered structure (controller/service/repo) is enough.
```

**Pragmatic middle ground:** the [layered architecture](./backend-architecture.md#3-layered-architecture-controller--service--repository)
(controller → service → repository) captures most benefits with less ceremony.
Adopt full clean architecture when domain complexity justifies it. Don't add
abstractions "just in case" (YAGNI).

---

## 9. Interview questions

**Q1. State the dependency rule in one sentence.**
Source-code dependencies point only inward, toward more stable, higher-level
policy (entities/use-cases); inner layers know nothing about outer layers
(frameworks, DB, UI).

**Q2. If control flows from a use-case out to the database, how do dependencies
still point inward?**
Via dependency inversion: the inner layer defines a repository *interface* (port);
the outer DB adapter implements it. Control flows outward at runtime, but the
source-code dependency (adapter → port) points inward.

**Q3. What lives in the entities layer vs the use-cases layer?**
Entities hold enterprise-wide business rules and invariants that exist
independent of any app (e.g. a Task can't be completed twice). Use-cases hold
application-specific workflows that orchestrate entities (CreateTask, ListTasks)
and define the ports they need.

**Q4. Clean vs Hexagonal vs Onion — are they different?**
They're variations of the same principle. Clean uses concentric rings
(entities/use-cases/adapters/frameworks); Hexagonal emphasizes symmetric ports &
adapters (driving/driven); Onion emphasizes a domain core wrapped by
infrastructure. The dependency rule is identical.

**Q5. Why not let the domain import the ORM directly?**
It couples business rules to a framework/DB, making them hard to test and change,
and lets persistence concerns leak into the domain. Keeping the domain
framework-free preserves the dependency rule and enables swapping infrastructure.

**Q6. How does clean architecture improve testability?**
Entities and use-cases are framework-free, so they're tested with fast in-memory
fakes for the ports (no DB/web server). This yields a broad base of quick unit
tests and fewer slow integration/E2E tests.

**Q7. What are DTOs for at boundaries?**
To translate between layers without leaking entities or ORM/serialization
concerns across boundaries — controllers map DTOs ↔ use-case inputs/outputs, and
gateways map entities ↔ DB rows, keeping the domain clean.

**Q8. What are the downsides of clean architecture?**
Boilerplate (interfaces, DTOs, mappers), more indirection and files, steeper
onboarding, and over-engineering risk for simple apps. It pays off for complex,
long-lived domains, not throwaway CRUD.

**Q9. Where do you wire concrete implementations?**
At the composition root (e.g. `main.py`/app factory), where the framework, repo,
and other adapters are constructed and injected into use-cases. It's the only
place that knows all concrete types.

**Q10. How would you swap Postgres for MongoDB in a clean architecture app?**
Write a new repository adapter implementing the existing `TaskRepository` port,
and change the composition root to inject it. Entities and use-cases remain
untouched because they depend only on the port.

**Q11. When would you NOT use clean architecture?**
For simple CRUD, prototypes, short-lived tools, or small teams where the extra
indirection outweighs the benefits. A lighter layered (controller/service/repo)
structure often suffices.

**Q12. How does clean architecture relate to SOLID?**
It's SOLID at the architectural scale: the Dependency Inversion Principle drives
the inward-pointing dependencies via ports; Single Responsibility separates
layers; Interface Segregation shapes small ports; Open/Closed lets you add
adapters without modifying the core.
